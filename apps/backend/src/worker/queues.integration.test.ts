import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import path from "node:path";
import type { ClaimedOutboxRow } from "@workspace/db/outbox";
import { Redis } from "ioredis";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { WorkerConfig } from "./config";
import type { QueueHooks, RunningQueues } from "./queues";
import type { Schedule } from "./schedules";
import { createWorkerApp } from "./worker-app";

const { TEST_DATABASE_URL, TEST_REDIS_URL } = process.env;

/**
 * The worker against a real Postgres (with 0219) and a real Redis, with a fake
 * for what each job sends. Uses its own Redis prefix and deletes its own rows.
 */
describe.skipIf(!TEST_DATABASE_URL || !TEST_REDIS_URL)("the worker's queues (integration)", { timeout: 40_000 }, () => {
  const refs: string[] = [];
  let startQueues: (config: WorkerConfig, hooks?: QueueHooks) => Promise<RunningQueues>;
  let outbox: typeof import("@workspace/db/outbox");
  let d: typeof import("@workspace/db");
  let running: RunningQueues | null = null;
  let prefix = "";

  const config = (values: Partial<WorkerConfig> = {}): WorkerConfig => {
    prefix = `tby:test-${randomUUID().slice(0, 8)}:q`;
    return { redisUrl: TEST_REDIS_URL!, prefix, port: 0, schedules: [], cronSecret: "s".repeat(20), cronUrls: {}, board: null, ...values };
  };
  const start = async (values: Partial<WorkerConfig>, hooks: QueueHooks) => (running = await startQueues(config(values), hooks));
  const add = async (count = 1) => {
    const jobs = Array.from({ length: count }, () => ({ kind: "digital-delivery", refId: randomUUID() }) as const);
    refs.push(...jobs.map((job) => job.refId));
    expect(await d.db.transaction((tx) => outbox.enqueueOutbox(tx, jobs))).toBe(true);
    return jobs.map((job) => job.refId);
  };
  const rowOf = async (refId: string) => (await d.db.select().from(d.jobOutbox).where(d.eq(d.jobOutbox.refId, refId)))[0]!;
  const until = (check: () => Promise<void> | void, timeout = 20_000) => vi.waitFor(check, { timeout, interval: 100 });

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    outbox = await import("@workspace/db/outbox");
    ({ startQueues } = await import("./queues"));
    outbox.setOutboxSwitchForTests(true);
  });
  afterEach(async () => {
    await running?.stop();
    running = null;
    const redis = new Redis(TEST_REDIS_URL!);
    for await (const keys of redis.scanStream({ match: `${prefix}:*` })) if ((keys as string[]).length) await redis.del(...(keys as string[]));
    redis.disconnect();
    if (refs.length) await d.db.delete(d.jobOutbox).where(d.inArray(d.jobOutbox.refId, refs.splice(0)));
  });
  afterAll(() => outbox?.setOutboxSwitchForTests(null));

  it("does every row once, with two workers running", async () => {
    const seen: string[] = [];
    const handle = async (row: ClaimedOutboxRow) => {
      seen.push(row.refId);
      return null;
    };
    const first = await start({}, { handle });
    const second = await startQueues({ ...config(), prefix, redisUrl: TEST_REDIS_URL! }, { handle });
    try {
      const mine = await add(40);
      await until(async () => {
        for (const refId of mine) expect((await rowOf(refId)).status).toBe("done");
      });
      expect([...seen].sort()).toEqual([...mine].sort());
    } finally {
      await second.stop();
      running = first;
    }
  });

  it("sends a failed row back to Postgres with its next time, and shows the failure", async () => {
    await start({}, { handle: async () => Promise.reject(new Error("Resend is down for buyer@example.com")) });
    const [refId] = await add();
    await until(async () => expect(await rowOf(refId!)).toMatchObject({ status: "pending", attempts: 1, lastError: "Resend is down for [email]" }));
    expect(new Date((await rowOf(refId!)).runAt).getTime()).toBeGreaterThan(Date.now());
    const queue = running!.queues.find((q) => q.name === "fulfillment")!;
    await until(async () => expect(await queue.getFailedCount()).toBe(1));
    // The job itself holds ids only.
    expect(Object.keys((await queue.getFailed())[0]!.data as object).sort()).toEqual(["claims", "outboxId", "v"]);
  });

  it("finishes a row whose job a wiped Redis forgot", async () => {
    const [refId] = await add();
    // Handed over, then Redis lost it: no job exists, only the row's claim.
    const [lost] = (await outbox.claimOutbox(d.db, { as: "queued", leaseSeconds: 0 })).filter((row) => row.refId === refId);
    expect(lost).toBeDefined();
    const handle = vi.fn(async () => null);
    await start({}, { handle });
    await until(async () => expect(await rowOf(refId!)).toMatchObject({ status: "done", attempts: 1 }));
    expect(handle).toHaveBeenCalledOnce();
  });

  it("does the rows itself while Redis is down", async () => {
    const handle = vi.fn(async () => null);
    // Nothing listens on this port.
    await start({ redisUrl: "redis://127.0.0.1:1" }, { handle, redisDownMs: 1_000 });
    const [refId] = await add();
    await until(async () => expect((await rowOf(refId!)).status).toBe("done"));
    expect(await running!.status()).toMatchObject({ redis: "down" });
  });

  it("leaves a big backlog in Postgres instead of a queue it would outgrow", async () => {
    let open = () => {};
    const gate = new Promise<void>((resolve) => (open = resolve));
    const mine = await add(320);
    await start({}, { handle: async () => gate.then(() => null) });
    const queue = running!.queues.find((q) => q.name === "fulfillment")!;
    await until(async () => expect(await queue.getWaitingCount()).toBeGreaterThanOrEqual(150));
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    expect(await queue.getWaitingCount()).toBeLessThanOrEqual(200);
    open();
    await until(async () => {
      const rows = await d.db.select({ status: d.jobOutbox.status, claims: d.jobOutbox.claims }).from(d.jobOutbox).where(d.inArray(d.jobOutbox.refId, mine));
      expect(rows.every((row) => row.status === "done" && row.claims === 1)).toBe(true);
    });
  });

  it("does the rows itself when Redis is up but takes no more jobs", async () => {
    const handle = vi.fn(async () => null);
    await start({}, { handle, redisDownMs: 1_000 });
    for (const queue of running!.queues) vi.spyOn(queue, "addBulk").mockRejectedValue(new Error("OOM command not allowed when used memory > 'maxmemory'"));
    const [refId] = await add();
    await until(async () => expect((await rowOf(refId!)).status).toBe("done"));
    expect(handle).toHaveBeenCalledOnce();
  });

  it("waits for the running job before it stops", async () => {
    let finish = () => {};
    const handle = vi.fn(() => new Promise<null>((resolve) => (finish = () => resolve(null))));
    await start({}, { handle });
    const [refId] = await add();
    await until(() => expect(handle).toHaveBeenCalledOnce());
    let stopped = false;
    const stopping = running!.stop().then(() => (stopped = true));
    running = null;
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(stopped).toBe(false);
    finish();
    await stopping;
    expect((await rowOf(refId!)).status).toBe("done");
  });

  describe("schedules", () => {
    const everySecond: Schedule = { name: "tick", app: "dashboard", group: "regular", pattern: "* * * * * *", timeoutSeconds: 5, attempts: 1, retryDelaySeconds: 0 };
    let server: Server;
    let url = "";
    const hits: { path?: string; auth?: string }[] = [];
    let answer = 200;

    beforeAll(async () => {
      server = createServer((request, response) => {
        hits.push({ path: request.url, auth: request.headers.authorization });
        response.writeHead(answer).end(JSON.stringify({ done: 1 }));
      });
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    });
    afterAll(() => server.close());

    it("calls the app's cron route with the secret, and says when one fails", async () => {
      hits.length = 0;
      answer = 200;
      await start({ schedules: [everySecond], cronUrls: { dashboard: url } }, {});
      await until(() => expect(hits.length).toBeGreaterThanOrEqual(2));
      expect(hits[0]).toEqual({ path: "/api/cron/tick", auth: `Bearer ${"s".repeat(20)}` });
      await until(async () => expect(await running!.status()).toEqual({ redis: "ready", outboxPassAgo: expect.any(Number), lateSchedules: [], failedSchedules: [] }));
      answer = 500;
      await until(async () => expect((await running!.status()).failedSchedules).toEqual(["tick"]));
    });

    it("keeps one schedule across restarts, and removes what is no longer listed", async () => {
      answer = 200;
      const daily = { ...everySecond, name: "daily", pattern: "0 5 * * *" };
      await start({ schedules: [daily, everySecond], cronUrls: { dashboard: url } }, {});
      const listed = async () => (await running!.queues.find((q) => q.name === "schedules")!.getJobSchedulers()).map((s) => s.key).sort();
      await until(async () => expect(await listed()).toEqual(["daily", "tick"]));
      const same = prefix;
      await running!.stop();
      running = await startQueues({ ...config({ schedules: [daily], cronUrls: { dashboard: url } }), prefix: same }, {});
      prefix = same;
      await until(async () => expect(await listed()).toEqual(["daily"]));
    });
  });

  it("serves the job screen only with its password, read-only, and plain health without", async () => {
    await start({}, { handle: async () => null });
    const app = createWorkerApp({
      status: running!.status,
      queues: running!.queues,
      board: { user: "tallaby", password: "p".repeat(16) },
      boardFiles: path.resolve(__dirname, "../../node_modules/@bull-board/ui"),
    });
    await until(async () => expect((await app.request("/status")).status).toBe(200));
    expect((await app.request("/health")).status).toBe(200);
    for (const page of ["/queues", "/queues/", "/queues/api/queues", "/queues/static/js/x.js"]) expect((await app.request(page)).status, page).toBe(401);
    const headers = { authorization: `Basic ${Buffer.from(`tallaby:${"p".repeat(16)}`).toString("base64")}` };
    expect((await app.request("/queues", { headers })).status).toBe(200);
    const listed = (await (await app.request("/queues/api/queues", { headers })).json()) as { queues: { name: string; readOnlyMode: boolean }[] };
    expect(listed.queues.map((queue) => [queue.name, queue.readOnlyMode])).toEqual([["messages", true], ["fulfillment", true], ["schedules", true]]);

    const closed = createWorkerApp({ status: running!.status, queues: running!.queues, board: null, boardFiles: "" });
    expect((await closed.request("/queues", { headers })).status).toBe(404);
  });
});
