import { db } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import {
  claimOutbox,
  finishOutbox,
  isMissingOutboxTable,
  reclaimStaleOutbox,
  type ClaimedOutboxRow,
  type OutboxOutcome,
} from "@workspace/db/outbox";
import { handleOutboxRow } from "./handlers";
import { isOutboxKind, JOB_POLICIES, jobErrorText, PermanentJobError, retryDelaySeconds, RUN_LEASE_SECONDS } from "./outbox.lib";

/**
 * Runs the outbox (0219). In the backend process this is the whole runner; with
 * BullMQ the worker only borrows `runOutboxRow`, and Postgres still decides
 * what is due, when to try again and when to give up.
 */

export const OUTBOX_TICK_MS = 2_000;
const RECLAIM_MS = 30_000;
/** Before 0219: how often to look whether the table came. */
const MISSING_TABLE_MS = 60_000;
/** Rows at the same time: well under the database pool. */
export const OUTBOX_CONCURRENCY = 5;

async function withTimeout<T>(work: Promise<T>, seconds: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${seconds} s`)), seconds * 1000);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

type Handle = typeof handleOutboxRow;

/** Does a claimed row's work and decides what becomes of it. Never throws. */
export async function decideOutcome(row: ClaimedOutboxRow, handle: Handle = handleOutboxRow): Promise<OutboxOutcome> {
  if (!isOutboxKind(row.kind)) return { status: "failed", error: "unknown kind of work" };
  const policy = JOB_POLICIES[row.kind];
  // Taken back from a dead process too many times: it may be what kills it.
  if (row.attempts > policy.maxAttempts) return { status: "failed", error: "interrupted too many times" };
  try {
    return { status: "done", result: await withTimeout(handle(row, row.kind), policy.timeoutSeconds) };
  } catch (error) {
    const text = jobErrorText(error);
    if (error instanceof PermanentJobError || row.attempts >= policy.maxAttempts) return { status: "failed", error: text };
    return { status: "retry", error: text, delaySeconds: retryDelaySeconds(policy, row.attempts) };
  }
}

/** One claimed (`running`) row, start to end. Throws only when its result can't be saved; its lease then runs out. */
export async function runOutboxRow(row: ClaimedOutboxRow, handle?: Handle): Promise<OutboxOutcome> {
  const outcome = await decideOutcome(row, handle);
  if (outcome.status === "failed") {
    logServerError("integration", "follow-up work failed", { outboxId: row.id, kind: row.kind, refId: row.refId, attempts: row.attempts, reason: outcome.error });
  }
  await finishOutbox(db, row, outcome);
  return outcome;
}

export type Loop = {
  /** Look for work now instead of at the next tick. */
  kick: () => void;
  /** Stops looking and waits for the pass that is running. */
  stop: () => Promise<void>;
  /** When a pass last went well (or the table was still missing). */
  lastRunAt: () => number;
};

/**
 * Calls `pass` every 2 seconds, one at a time, and at once again while it
 * answers that there may be more. Also takes back rows whose process died.
 * Before 0219 it only looks once a minute.
 */
export function startOutboxLoop(pass: () => Promise<boolean>): Loop {
  let stopping = false;
  let current: Promise<void> | null = null;
  let reclaimedAt = 0;
  let notBefore = 0;
  let lastRunAt = Date.now();

  const run = async () => {
    try {
      if (Date.now() - reclaimedAt >= RECLAIM_MS) {
        await reclaimStaleOutbox(db);
        reclaimedAt = Date.now();
      }
      while (!stopping && (await pass()));
      lastRunAt = Date.now();
    } catch (error) {
      if (isMissingOutboxTable(error)) {
        lastRunAt = Date.now();
        notBefore = Date.now() + MISSING_TABLE_MS;
      } else logServerError("integration", "outbox pass failed", {}, error);
    }
  };

  const kick = () => {
    if (stopping || current || Date.now() < notBefore) return;
    current = run().finally(() => {
      current = null;
    });
  };
  const timer = setInterval(kick, OUTBOX_TICK_MS);
  timer.unref();

  return {
    kick,
    lastRunAt: () => lastRunAt,
    stop: async () => {
      stopping = true;
      clearInterval(timer);
      await current;
    },
  };
}

/**
 * The runner without a queue: claims only as many rows as it has free places
 * and starts them at once, so a slow call holds one place, never the others.
 * `stop` also waits for the rows it started. The worker container passes
 * `when`: it runs rows itself only while its Redis is down.
 */
export function startDirectOutboxRunner(handle?: Handle, when: () => boolean = () => true): Loop {
  const running = new Set<Promise<void>>();

  const loop = startOutboxLoop(async () => {
    const free = OUTBOX_CONCURRENCY - running.size;
    if (free <= 0 || !when()) return false;
    const rows = await claimOutbox(db, { as: "running", limit: free, leaseSeconds: RUN_LEASE_SECONDS });
    for (const row of rows) {
      const work: Promise<void> = runOutboxRow(row, handle)
        .then(
          () => undefined,
          (error) => logServerError("integration", "follow-up result not saved", { outboxId: row.id, kind: row.kind }, error),
        )
        .finally(() => {
          running.delete(work);
          loop.kick();
        });
      running.add(work);
    }
    return false;
  });

  return {
    ...loop,
    stop: async () => {
      await loop.stop();
      await Promise.all(running);
    },
  };
}
