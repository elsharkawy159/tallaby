import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

/** Admin › System against a real Postgres with 0219. Each write is rolled back. */
describe.skipIf(!TEST_DATABASE_URL)("admin jobs (integration)", () => {
  const adminId = randomUUID();
  const sellerId = randomUUID();
  let lib: typeof import("./jobs-admin.server");
  let d: typeof import("@workspace/db");
  class Undo extends Error {}

  type Tx = Parameters<Parameters<(typeof import("@workspace/db"))["db"]["transaction"]>[0]>[0];
  const inUndone = async (work: (tx: Tx) => Promise<void>) => {
    await expect(
      d.db.transaction(async (tx) => {
        await work(tx);
        throw new Undo();
      }),
    ).rejects.toBeInstanceOf(Undo);
  };
  const failedRow = async (tx: Tx) => {
    const [row] = await tx
      .insert(d.jobOutbox)
      .values({ kind: "digital-delivery", refId: randomUUID(), dedupeKey: `test:${randomUUID()}`, status: "failed", attempts: 8, lastError: "Resend is down", finishedAt: new Date().toISOString() })
      .returning({ id: d.jobOutbox.id });
    return row!.id;
  };
  const audits = (tx: Tx) => tx.select({ action: d.adminAuditLog.action, targetId: d.adminAuditLog.targetId }).from(d.adminAuditLog).where(d.eq(d.adminAuditLog.actorId, adminId));

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    lib = await import("./jobs-admin.server");
    await createAuthUsers(adminId, sellerId);
    await d.db.insert(d.users).values([
      { id: adminId, isGuest: false, role: "admin", isVerified: true },
      { id: sellerId, isGuest: false, role: "seller", isVerified: true },
    ]);
  });
  afterAll(async () => {
    await d?.db.delete(d.users).where(d.inArray(d.users.id, [adminId, sellerId]));
  });

  it("lists failed work and retries it once, logged", async () => {
    await inUndone(async (tx) => {
      const id = await failedRow(tx);
      const overview = await lib.getJobsOverview(adminId, tx);
      expect(overview.failed.find((job) => job.id === id)).toMatchObject({ kind: "digital-delivery", error: "Resend is down", orderNumber: null });
      expect(await lib.retryFailedJob(adminId, id, tx)).toEqual({ success: true });
      expect(await lib.retryFailedJob(adminId, id, tx)).toEqual({ success: false, error: "not_failed" });
      const [row] = await tx.select().from(d.jobOutbox).where(d.eq(d.jobOutbox.id, id));
      expect(row).toMatchObject({ status: "pending", attempts: 0 });
      expect(await audits(tx)).toEqual([{ action: "retry_job", targetId: id }]);
    });
  });

  it("turns the switch on and off, logged", async () => {
    await inUndone(async (tx) => {
      expect(await lib.setJobOutboxSwitch(adminId, true, tx)).toEqual({ success: true });
      expect((await lib.getJobsOverview(adminId, tx)).health.on).toBe(true);
      expect(await lib.setJobOutboxSwitch(adminId, false, tx)).toEqual({ success: true });
      expect((await lib.getJobsOverview(adminId, tx)).health.on).toBe(false);
      expect(await audits(tx)).toHaveLength(2);
    });
  });

  it("does nothing for anyone but an admin", async () => {
    await inUndone(async (tx) => {
      const id = await failedRow(tx);
      expect(await lib.retryFailedJob(sellerId, id, tx)).toEqual({ success: false, error: "not_admin" });
      expect(await lib.setJobOutboxSwitch(sellerId, true, tx)).toEqual({ success: false, error: "not_admin" });
      await expect(lib.getJobsOverview(sellerId, tx)).rejects.toThrow();
    });
  });
});
