import { randomUUID } from "node:crypto";
import { db, eq, freelancers, freelancerServices, sql, users } from "@workspace/db";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// Only the last step leaves our database: it records what would be sent.
const outbox = vi.hoisted(() => [] as { emailType: string; referenceId: string; recipient: string; subject: string; metadata?: unknown }[]);
vi.mock("./send-once", () => ({
  sendOnce: async (mail: (typeof outbox)[number]) => {
    outbox.push(mail);
    return { status: "sent", emailId: null };
  },
}));

import { sendFreelancerServiceReviewed } from "./freelancer-email";

describe.skipIf(!process.env.TEST_DATABASE_URL)("freelancer service reviewed (database)", { timeout: 60_000 }, () => {
  const me = randomUUID();
  const id = randomUUID();
  const login = `qa-${me}@example.test`;
  const change = (set: Partial<typeof freelancerServices.$inferInsert>) => db.update(freelancerServices).set(set).where(eq(freelancerServices.id, id));

  beforeEach(async () => {
    outbox.length = 0;
    if ((await db.select().from(freelancers).where(eq(freelancers.userId, me))).length > 0) return;
    await db.execute(sql`INSERT INTO auth.users (id, email) VALUES (${me}, ${login})`);
    await db.insert(users).values({ id: me, isGuest: false }).onConflictDoNothing();
    await db.insert(freelancers).values({ userId: me, displayName: "Mona", contactEmail: "shown-to-sellers@example.test" });
    await db.insert(freelancerServices).values({ id, freelancerId: me, title: "Meta ads here", category: "media_buying", description: "I run your ads on Meta and report every week." });
  });
  afterAll(async () => {
    // Everything this person has goes with the account.
    await db.execute(sql`DELETE FROM auth.users WHERE id = ${me}`);
  });

  it("sends nothing before a decision or for an unknown service", async () => {
    expect(await sendFreelancerServiceReviewed({ serviceId: id })).toEqual({ status: "skipped", reason: "not_found" });
    expect(await sendFreelancerServiceReviewed({ serviceId: randomUUID() })).toEqual({ status: "skipped", reason: "not_found" });
    expect(outbox).toEqual([]);
  });

  it("goes to the login email, once per decision", async () => {
    await change({ status: "rejected", rejectReason: "Add a price", lastDecision: "rejected", lastDecisionAt: "2026-12-01 10:00:00+00" });
    await sendFreelancerServiceReviewed({ serviceId: id });
    await sendFreelancerServiceReviewed({ serviceId: id });
    await change({ status: "rejected", rejectReason: "Add a price", lastDecision: "rejected", lastDecisionAt: "2026-12-02 10:00:00+00" });
    await sendFreelancerServiceReviewed({ serviceId: id });
    expect(outbox.map((mail) => mail.recipient)).toEqual(Array(3).fill(login));
    expect(outbox[0]).toMatchObject({ emailType: "freelancer_service_reviewed", metadata: { outcome: "rejected" } });
    expect(outbox[1]!.referenceId).toBe(outbox[0]!.referenceId);
    expect(outbox[2]!.referenceId).not.toBe(outbox[0]!.referenceId);
  });

  it("sends nothing once the service is deleted", async () => {
    await change({ lastDecision: "approved", lastDecisionAt: "2026-12-03 10:00:00+00", deletedAt: "2026-12-03 11:00:00+00" });
    expect(await sendFreelancerServiceReviewed({ serviceId: id })).toEqual({ status: "skipped", reason: "not_found" });
  });
});
