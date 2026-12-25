import { randomUUID } from "node:crypto";
import { inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as DB_RELATIONS from "../drizzle/relations";
import * as DB_SCHEMA from "../drizzle/schema";
import {
  claimOutbox,
  enqueueOutbox,
  finishOutbox,
  isInOutbox,
  JOB_OUTBOX_SWITCH,
  purgeFinishedOutbox,
  readOutboxHealth,
  reclaimStaleOutbox,
  releaseOutbox,
  retryFailedOutbox,
  startOutbox,
} from "./outbox.server";

const schema = { ...DB_SCHEMA, ...DB_RELATIONS };
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

/** Against a real Postgres: the rows, the claims and the races. Needs 0219. */
describe.skipIf(!TEST_DATABASE_URL)("job outbox (integration)", () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false });
  const db = drizzle(client, { schema });
  const table = schema.jobOutbox;
  const refs: string[] = [];
  let wasOn: boolean | null = null;

  const confirmation = () => {
    const refId = randomUUID();
    refs.push(refId);
    return { kind: "order-confirmation-email", refId } as const;
  };
  const rowOf = async (refId: string) => (await db.select().from(table).where(sql`${table.refId} = ${refId}`))[0];
  const setSwitch = (on: boolean) =>
    db.execute(sql`INSERT INTO platform_switches (key, enabled) VALUES (${JOB_OUTBOX_SWITCH}, ${on})
                   ON CONFLICT (key) DO UPDATE SET enabled = excluded.enabled`);
  const claim = () => claimOutbox(db, { as: "running", leaseSeconds: 60, limit: 50 });

  beforeAll(async () => {
    const [row] = await db.select().from(schema.platformSwitches).where(sql`key = ${JOB_OUTBOX_SWITCH}`);
    wasOn = row?.enabled ?? null;
  });
  beforeEach(async () => {
    await setSwitch(true);
    if (refs.length) await db.delete(table).where(inArray(table.refId, refs));
  });
  afterAll(async () => {
    if (refs.length) await db.delete(table).where(inArray(table.refId, refs));
    if (wasOn === null) await db.execute(sql`DELETE FROM platform_switches WHERE key = ${JOB_OUTBOX_SWITCH}`);
    else await setSwitch(wasOn);
    await client.end();
  });

  it("lives and dies with the caller's transaction", async () => {
    const job = confirmation();
    await expect(
      db.transaction(async (tx) => {
        expect(await enqueueOutbox(tx, [job])).toBe(true);
        throw new Error("the order failed");
      }),
    ).rejects.toThrow("the order failed");
    expect(await rowOf(job.refId)).toBeUndefined();

    await db.transaction((tx) => enqueueOutbox(tx, [job]));
    expect(await rowOf(job.refId)).toMatchObject({ status: "pending", attempts: 0 });
  });

  it("leaves the caller's transaction usable when its insert fails", async () => {
    const good = confirmation();
    await db.transaction(async (tx) => {
      expect(await enqueueOutbox(tx, [{ kind: "order-confirmation-email", refId: "not-a-uuid" }])).toBe(false);
      expect(await enqueueOutbox(tx, [good])).toBe(true);
    });
    expect(await rowOf(good.refId)).toBeDefined();
  });

  it("writes nothing while the switch is off", async () => {
    await setSwitch(false);
    const job = confirmation();
    expect(await db.transaction((tx) => enqueueOutbox(tx, [job]))).toBe(false);
    expect(await isInOutbox(db, job)).toBe(false);
  });

  it("keeps one row for the same event, and waits again only after it finished", async () => {
    const job = confirmation();
    const write = () => db.transaction((tx) => enqueueOutbox(tx, [job]));
    await Promise.all([write(), write(), write()]);
    expect((await db.select().from(table).where(sql`${table.refId} = ${job.refId}`)).length).toBe(1);
    const [claimed] = (await claim()).filter((row) => row.refId === job.refId);
    await write();
    expect((await rowOf(job.refId))?.status).toBe("running");
    await finishOutbox(db, claimed!, { status: "done", result: "no_email" });
    await write();
    expect(await rowOf(job.refId)).toMatchObject({ status: "pending", attempts: 0, result: null, finishedAt: null });
  });

  it("never gives one row to two runners", async () => {
    const jobs = Array.from({ length: 30 }, confirmation);
    await db.transaction((tx) => enqueueOutbox(tx, jobs));
    const mine = new Set<string>(jobs.map((job) => job.refId));
    const taken = (await Promise.all(Array.from({ length: 6 }, () => claimOutbox(db, { as: "running", leaseSeconds: 60, limit: 10 }))))
      .flat()
      .filter((row) => mine.has(row.refId));
    expect(new Set(taken.map((row) => row.id)).size).toBe(taken.length);
    expect(taken.length).toBe(30);
  });

  it("refuses the result of a claim that was taken back", async () => {
    const job = confirmation();
    await db.transaction((tx) => enqueueOutbox(tx, [job]));
    const [first] = (await claim()).filter((row) => row.refId === job.refId);
    await db.execute(sql`UPDATE job_outbox SET locked_until = now() - interval '1 second' WHERE id = ${first!.id}`);
    expect(await reclaimStaleOutbox(db)).toBeGreaterThanOrEqual(1);
    const [second] = (await claim()).filter((row) => row.refId === job.refId);
    expect(second).toMatchObject({ id: first!.id, attempts: 2 });
    expect(await finishOutbox(db, first!, { status: "done" })).toBe(false);
    expect(await finishOutbox(db, second!, { status: "done" })).toBe(true);
  });

  it("waits before a retry, and a failed row can be tried afresh", async () => {
    const job = confirmation();
    await db.transaction((tx) => enqueueOutbox(tx, [job]));
    const [first] = (await claim()).filter((row) => row.refId === job.refId);
    await finishOutbox(db, first!, { status: "retry", error: "resend is down", delaySeconds: 600 });
    expect((await claim()).some((row) => row.refId === job.refId)).toBe(false);
    await db.execute(sql`UPDATE job_outbox SET run_at = now() WHERE id = ${first!.id}`);
    const [again] = (await claim()).filter((row) => row.refId === job.refId);
    await finishOutbox(db, again!, { status: "failed", error: "gave up" });
    expect((await readOutboxHealth(db)).failed).toBeGreaterThanOrEqual(1);
    expect(await retryFailedOutbox(db, first!.id)).toMatchObject({ kind: job.kind, refId: job.refId });
    expect(await rowOf(job.refId)).toMatchObject({ status: "pending", attempts: 0 });
    expect(await retryFailedOutbox(db, first!.id)).toBeNull();
  });

  it("hands a queued row to one worker, and costs no try when the queue lost it", async () => {
    const job = confirmation();
    await db.transaction((tx) => enqueueOutbox(tx, [job]));
    const queued = async () => (await claimOutbox(db, { as: "queued", leaseSeconds: 60 })).find((row) => row.refId === job.refId)!;
    const lost = await queued();
    await db.execute(sql`UPDATE job_outbox SET locked_until = now() - interval '1 second' WHERE id = ${lost.id}`);
    await reclaimStaleOutbox(db);
    const row = await queued();
    expect(await startOutbox(db, { id: lost.id, claims: lost.claims, leaseSeconds: 60 })).toBeNull();
    const started = await Promise.all([1, 2, 3].map(() => startOutbox(db, { id: row.id, claims: row.claims, leaseSeconds: 60 })));
    expect(started.filter(Boolean)).toHaveLength(1);
    expect(started.find(Boolean)).toMatchObject({ attempts: 1 });
  });

  it("keeps the age of a row nobody finishes, however often it is handed over", async () => {
    const job = confirmation();
    await db.transaction((tx) => enqueueOutbox(tx, [job]));
    await db.execute(sql`UPDATE job_outbox SET run_at = now() - interval '1 hour' WHERE ref_id = ${job.refId}`);
    for (let i = 0; i < 3; i++) {
      await claimOutbox(db, { as: "queued", leaseSeconds: 0 });
      expect((await readOutboxHealth(db)).oldestDueSeconds).toBeGreaterThan(3_500);
      await reclaimStaleOutbox(db);
      expect((await readOutboxHealth(db)).oldestDueSeconds).toBeGreaterThan(3_500);
    }
  });

  it("claims only the kinds it is asked for", async () => {
    const job = confirmation();
    await db.transaction((tx) => enqueueOutbox(tx, [job]));
    const has = async (filter: { only?: string[]; except?: string[] }) =>
      (await claimOutbox(db, { as: "running", leaseSeconds: 60, ...filter })).some((row) => row.refId === job.refId);
    expect(await has({ only: ["digital-delivery"] })).toBe(false);
    expect(await has({ except: [job.kind] })).toBe(false);
    expect(await has({ except: ["digital-delivery"] })).toBe(true);
  });

  it("puts back what a queue wouldn't take, unless a worker already has it", async () => {
    const [refused, started] = [confirmation(), confirmation()];
    await db.transaction((tx) => enqueueOutbox(tx, [refused, started]));
    const rows = await claimOutbox(db, { as: "queued", leaseSeconds: 60 });
    const running = rows.find((row) => row.refId === started.refId)!;
    await startOutbox(db, { id: running.id, claims: running.claims, leaseSeconds: 60 });
    await releaseOutbox(db, rows);
    expect(await rowOf(refused.refId)).toMatchObject({ status: "pending", attempts: 0 });
    expect(await rowOf(started.refId)).toMatchObject({ status: "running" });
  });

  it("deletes only what finished over 30 days ago", async () => {
    const [old, recent] = [confirmation(), confirmation()];
    await db.transaction((tx) => enqueueOutbox(tx, [old, recent]));
    for (const row of await claim()) await finishOutbox(db, row, { status: "done" });
    await db.execute(sql`UPDATE job_outbox SET finished_at = now() - interval '31 days' WHERE ref_id = ${old.refId}`);
    await purgeFinishedOutbox(db);
    expect(await rowOf(old.refId)).toBeUndefined();
    expect(await rowOf(recent.refId)).toBeDefined();
  });
});
