import { db } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { claimOutbox, releaseOutbox, startOutbox, type ClaimedOutboxRow } from "@workspace/db/outbox";
import { Queue, UnrecoverableError, Worker, type Job } from "bullmq";
import { Redis } from "ioredis";
import { z } from "zod";
import { callCron } from "./call-cron";
import type { WorkerConfig } from "./config";
import { JOB_POLICIES, jobErrorText, RUN_LEASE_SECONDS, type JobPolicy } from "./outbox.lib";
import { runOutboxRow, startDirectOutboxRunner, startOutboxLoop, type Loop } from "./run-outbox";
import { intervalMinutes, type Schedule } from "./schedules";

/**
 * BullMQ in the worker container (docs/plans/redis-bullmq.md §7).
 *
 * Follow-up work: Postgres owns it. The relay claims due rows, adds one job per
 * claim holding only the row's id, and the job does the row. A failed row goes
 * back to Postgres with its next time, so a wiped Redis loses nothing. While
 * Redis is down the worker does the rows itself, as the backend would.
 *
 * Schedules: BullMQ job schedulers, from schedules.ts.
 */

type OutboxQueue = JobPolicy["queue"];

/** Jobs at once, and per second. Emails take half of Resend's 10 a second per team; campaigns and reminders send too. */
const OUTBOX_QUEUES: Record<OutboxQueue, { concurrency: number; limiter?: { max: number; duration: number } }> = {
  messages: { concurrency: 4, limiter: { max: 5, duration: 1000 } },
  fulfillment: { concurrency: 3 },
};
const SCHEDULE_CONCURRENCY = 4;

/** Rows handed over at a time. */
const RELAY_BATCH = 50;
/**
 * Jobs waiting in one queue at most, well under what it does within a row's
 * lease. The rest waits in Postgres: a row whose lease ran out in a long queue
 * would be added again and again.
 */
const MAX_WAITING = 200;
/** How long a row may wait in the queue before Postgres takes it back. */
const QUEUED_LEASE_SECONDS = 5 * 60;
/** Redis may blink; after this the worker does the rows itself. */
const REDIS_DOWN_MS = 15_000;
const SCHEDULE_SYNC_MS = 5 * 60_000;

const KEEP = {
  removeOnComplete: { age: 24 * 60 * 60, count: 1_000 },
  removeOnFail: { age: 14 * 24 * 60 * 60, count: 5_000 },
};

const outboxJobSchema = z.object({ v: z.literal(1), outboxId: z.string().uuid(), claims: z.number().int().positive() });
const scheduleJobSchema = z.object({ v: z.literal(1), schedule: z.string().max(60) });

export type ScheduleRun = { at: number; ok: boolean; seconds: number; error?: string };

export type WorkerStatus = {
  redis: "ready" | "down";
  /** Seconds since a pass over the outbox last went well. */
  outboxPassAgo: number;
  /** Schedules whose last run failed, or that have not run for twice their interval. */
  lateSchedules: string[];
  failedSchedules: string[];
};

export type RunningQueues = {
  queues: Queue[];
  status: () => Promise<WorkerStatus>;
  stop: () => Promise<void>;
};

export type QueueHooks = {
  /** Test seams. */
  handle?: (row: ClaimedOutboxRow) => Promise<string | null>;
  call?: typeof callCron;
  redisDownMs?: number;
};

export async function startQueues(config: WorkerConfig, hooks: QueueHooks = {}): Promise<RunningQueues> {
  const startedAt = Date.now();
  const { prefix } = config;
  let lastErrorAt = 0;
  const onError = (error: Error) => {
    if (Date.now() - lastErrorAt < 60_000) return;
    lastErrorAt = Date.now();
    logServerError("integration", "queue Redis problem", { code: (error as { code?: string }).code ?? error.name });
  };

  // Adding fails at once while Redis is down; the workers' own connections wait for it.
  const producer = new Redis(config.redisUrl, {
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    commandTimeout: 5_000,
    retryStrategy: (attempt) => Math.min(attempt * 200, 5_000),
  });
  producer.on("error", onError);
  const consumer = new Redis(config.redisUrl, { maxRetriesPerRequest: null, retryStrategy: (attempt) => Math.min(attempt * 200, 5_000) });
  consumer.on("error", onError);

  let downSince: number | null = Date.now();
  producer.on("ready", () => {
    downSince = null;
  });
  producer.on("close", () => {
    downSince ??= Date.now();
  });
  const redisReady = () => producer.status === "ready";
  // A full Redis answers but takes no job, which is as good as down.
  let refusedSince: number | null = null;
  const longAgo = (since: number | null) => since !== null && Date.now() - since >= (hooks.redisDownMs ?? REDIS_DOWN_MS);
  const redisGone = () => longAgo(downSince) || longAgo(refusedSince);

  // ── Follow-up work ───────────────────────────────────────────────────────

  const outboxNames = Object.keys(OUTBOX_QUEUES) as OutboxQueue[];
  const outboxQueues = Object.fromEntries(
    outboxNames.map((name) => [name, new Queue(name, { connection: producer, prefix, defaultJobOptions: { ...KEEP, attempts: 1 } })]),
  ) as Record<OutboxQueue, Queue>;

  const kindsOf = (queue: OutboxQueue) => Object.entries(JOB_POLICIES).flatMap(([kind, policy]) => (policy.queue === queue ? [kind] : []));

  /** Hands one queue's due rows over. True when there may be more. */
  const relayTo = async (name: OutboxQueue): Promise<boolean> => {
    const queue = outboxQueues[name];
    const room = MAX_WAITING - (await queue.getWaitingCount());
    if (room <= 0) return false;
    const limit = Math.min(RELAY_BATCH, room);
    // A kind this build doesn't know goes through `messages`, where it is failed and shown.
    const kinds = name === "messages" ? { except: kindsOf("fulfillment") } : { only: kindsOf(name) };
    const rows = await claimOutbox(db, { as: "queued", limit, leaseSeconds: QUEUED_LEASE_SECONDS, ...kinds });
    if (rows.length === 0) return false;
    try {
      await queue.addBulk(
        rows.map((row) => ({
          name: row.kind,
          data: { v: 1, outboxId: row.id, claims: row.claims },
          // A claim is one job, however often it is added.
          opts: { jobId: `ob-${row.id}-${row.claims}` },
        })),
      );
      refusedSince = null;
      return rows.length === RELAY_BATCH;
    } catch (error) {
      refusedSince ??= Date.now();
      onError(error as Error);
      await releaseOutbox(db, rows);
      return false;
    }
  };

  const relay = startOutboxLoop(async () => {
    if (!redisReady()) return false;
    let more = false;
    for (const name of outboxNames) more = (await relayTo(name)) || more;
    return more;
  });

  const direct: Loop = startDirectOutboxRunner(hooks.handle, redisGone);

  const doOutboxJob = async (job: Job) => {
    const data = outboxJobSchema.safeParse(job.data);
    if (!data.success) throw new UnrecoverableError("unknown job payload");
    const row = await startOutbox(db, { id: data.data.outboxId, claims: data.data.claims, leaseSeconds: RUN_LEASE_SECONDS });
    // Taken back meanwhile, or this is a stalled job run again: whoever has the row does it.
    if (!row) return { status: "not_mine" };
    const outcome = await runOutboxRow(row, hooks.handle);
    // Shown as failed here; Postgres decides about the next try.
    if (outcome.status !== "done") throw new UnrecoverableError(outcome.error);
    return outcome;
  };

  // ── Schedules ────────────────────────────────────────────────────────────

  const scheduleQueue = new Queue("schedules", { connection: producer, prefix, defaultJobOptions: KEEP });
  const byName = new Map(config.schedules.map((schedule) => [schedule.name, schedule]));
  const runsKey = `${prefix}:schedule-runs`;

  /** Makes Redis hold exactly our schedules: adds, changes and removes. Again every 5 minutes, in case Redis was wiped. */
  const syncSchedules = async () => {
    const existing = await scheduleQueue.getJobSchedulers(0, -1);
    const patterns = new Map(existing.map((scheduler) => [scheduler.key, scheduler.pattern]));
    for (const schedule of config.schedules) {
      // An unchanged one is left alone, so a restart never moves its next run.
      if (patterns.get(schedule.name) === schedule.pattern) continue;
      await scheduleQueue.upsertJobScheduler(
        schedule.name,
        { pattern: schedule.pattern, tz: "UTC" },
        {
          name: schedule.name,
          data: { v: 1, schedule: schedule.name },
          opts: { attempts: schedule.attempts, backoff: { type: "fixed", delay: schedule.retryDelaySeconds * 1000, jitter: 0.5 } },
        },
      );
    }
    for (const key of patterns.keys()) if (!byName.has(key)) await scheduleQueue.removeJobScheduler(key);
  };

  const recordRun = async (name: string, run: ScheduleRun) => {
    await producer.hset(runsKey, name, JSON.stringify(run)).catch(onError);
  };

  const doSchedule = async (job: Job) => {
    const data = scheduleJobSchema.safeParse(job.data);
    const schedule: Schedule | undefined = data.success ? byName.get(data.data.schedule) : undefined;
    // Turned off since it was added.
    if (!schedule) return { status: "not_scheduled" };
    const began = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), (schedule.timeoutSeconds + 15) * 1000);
    const seconds = () => Math.round((Date.now() - began) / 1000);
    try {
      const answer = await (hooks.call ?? callCron)(`${config.cronUrls[schedule.app]}/api/cron/${schedule.name}`, config.cronSecret!, controller.signal);
      await recordRun(schedule.name, { at: Date.now(), ok: true, seconds: seconds() });
      return answer;
    } catch (error) {
      const text = controller.signal.aborted ? `no answer in ${schedule.timeoutSeconds + 15} s` : jobErrorText(error);
      await recordRun(schedule.name, { at: Date.now(), ok: false, seconds: seconds(), error: text });
      logServerError("integration", "scheduled job failed", { schedule: schedule.name, attempt: job.attemptsMade + 1, reason: text });
      throw new Error(text);
    } finally {
      clearTimeout(timer);
    }
  };

  const workers = [
    ...outboxNames.map((name) => new Worker(name, doOutboxJob, { connection: consumer, prefix, ...OUTBOX_QUEUES[name] })),
    new Worker("schedules", doSchedule, { connection: consumer, prefix, concurrency: SCHEDULE_CONCURRENCY }),
  ];
  for (const worker of workers) worker.on("error", onError);
  for (const queue of [...Object.values(outboxQueues), scheduleQueue]) queue.on("error", onError);

  let syncing: Promise<void> | null = null;
  const sync = () => {
    if (syncing || !redisReady()) return;
    syncing = syncSchedules()
      .catch(onError)
      .finally(() => {
        syncing = null;
      });
  };
  producer.on("ready", sync);
  sync();
  const syncTimer = setInterval(sync, SCHEDULE_SYNC_MS);
  syncTimer.unref();

  return {
    queues: [...Object.values(outboxQueues), scheduleQueue],

    status: async () => {
      const ready = redisReady();
      const lateSchedules: string[] = [];
      const failedSchedules: string[] = [];
      if (ready) {
        const runs = await producer.hgetall(runsKey).catch(() => ({}) as Record<string, string>);
        for (const schedule of config.schedules) {
          const raw = runs[schedule.name];
          const run = raw ? (JSON.parse(raw) as ScheduleRun) : null;
          const allowed = (2 * intervalMinutes(schedule.pattern) + 10) * 60_000;
          // Counted from this worker's start at the earliest: it can't be late for what it wasn't there for.
          if (Date.now() - Math.max(run?.at ?? 0, startedAt) > allowed) lateSchedules.push(schedule.name);
          if (run && !run.ok) failedSchedules.push(schedule.name);
        }
      }
      return {
        redis: ready ? "ready" : "down",
        outboxPassAgo: Math.round((Date.now() - Math.max(relay.lastRunAt(), direct.lastRunAt())) / 1000),
        lateSchedules,
        failedSchedules,
      };
    },

    stop: async () => {
      clearInterval(syncTimer);
      await Promise.all([relay.stop(), direct.stop()]);
      const closeAll = async (force: boolean) => {
        // Not forced: waits for the jobs that are running.
        await Promise.all(workers.map((worker) => worker.close(force)));
        await Promise.all([...Object.values(outboxQueues), scheduleQueue].map((queue) => queue.close()));
      };
      if (redisReady()) await closeAll(false);
      // Without Redis no job is running, and closing would wait for it to come back.
      else await Promise.race([closeAll(true).catch(() => undefined), new Promise((resolve) => setTimeout(resolve, 1_000).unref())]);
      producer.disconnect();
      consumer.disconnect();
    },
  };
}
