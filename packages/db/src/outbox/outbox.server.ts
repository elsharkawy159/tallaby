/**
 * The outbox of follow-up work (0219, docs/plans/redis-bullmq.md §8.1).
 *
 * Writing: `enqueueOutbox(tx, jobs)` inside the transaction of the change. It
 * answers whether the rows were written; when they weren't (the switch is off,
 * 0219 isn't applied, or the insert failed) the caller sends the way it did
 * before the outbox, after its commit. It never breaks the caller's
 * transaction: an order is worth more than its email.
 *
 * Running: `claimOutbox` → `startOutbox` (only when a queue sits in between)
 * → the work → `finishOutbox`. A result is written only while the row is still
 * that claim's, and `reclaimStaleOutbox` takes back rows whose process died.
 * Work can therefore run twice, never zero times: every handler must be safe
 * to repeat.
 */
import { sql } from "drizzle-orm";

import type { db as dbType } from "../drizzle/database";
import { logServerError } from "../log";
import { outboxDedupeKey, type ClaimedOutboxRow, type OutboxJob, type OutboxOutcome } from "./outbox.types";

type Db = typeof dbType;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Queryable = Db | Tx;

/** The platform switch that turns writing on; also listed in packages/lib's `PLATFORM_SWITCHES`. */
export const JOB_OUTBOX_SWITCH = "job_outbox";

export const OUTBOX_CLAIM_LIMIT = 50;
export const OUTBOX_RETENTION_DAYS = 30;
/** After a missing table, how long a process sends the old way without asking again. */
const MISSING_TABLE_BACKOFF_MS = 60_000;

let missingUntil = 0;

const rowsOf = <T>(result: unknown): T[] => [...(result as Iterable<T>)];

function isMissingTable(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return (e?.cause?.code ?? e?.code) === "42P01";
}

let switchForTests: boolean | null = null;

async function outboxIsOn(q: Queryable): Promise<boolean> {
  if (switchForTests !== null) return switchForTests;
  const [row] = rowsOf<{ enabled: boolean | null }>(
    await q.execute(sql`SELECT enabled FROM platform_switches WHERE key = ${JOB_OUTBOX_SWITCH}`),
  );
  return row?.enabled === true;
}

/**
 * Writes the jobs in the caller's transaction. False: nothing was written, so
 * the caller must send them itself after its commit.
 *
 * Work that finished is set waiting again when the same event comes back (an
 * order cancelled, reopened and cancelled again), as calling the sender twice
 * did; each handler decides whether there is still something to send.
 */
export async function enqueueOutbox(tx: Tx, jobs: readonly OutboxJob[]): Promise<boolean> {
  if (jobs.length === 0) return true;
  if (Date.now() < missingUntil) return false;
  // Read as every switch is inside a transaction (0160 is older than any caller); off costs this one read.
  if (!(await outboxIsOn(tx))) return false;
  try {
    // A savepoint: a failed insert must not abort the order around it.
    await tx.transaction(async (savepoint) => {
      const values = jobs.map(
        (job) =>
          sql`(${job.kind}, ${job.refId}::uuid, ${job.sellerId ?? null}::uuid, ${job.storeId ?? null}::uuid, ${JSON.stringify(job.payload ?? {})}::jsonb, ${outboxDedupeKey(job)})`,
      );
      await savepoint.execute(sql`
        INSERT INTO job_outbox AS o (kind, ref_id, seller_id, store_id, payload, dedupe_key)
        VALUES ${sql.join(values, sql`, `)}
        ON CONFLICT (dedupe_key) DO UPDATE
           SET status = 'pending', attempts = 0, run_at = now(), payload = excluded.payload,
               result = NULL, last_error = NULL, finished_at = NULL
         WHERE o.status IN ('done', 'failed')
      `);
    });
    return true;
  } catch (error) {
    if (isMissingTable(error)) missingUntil = Date.now() + MISSING_TABLE_BACKOFF_MS;
    logServerError("integration", "outbox write failed, sending directly", { kinds: jobs.map((job) => job.kind).join(",") }, error);
    return false;
  }
}

/** Is this work in the outbox? For callers that run after another function's commit. False when it can't be read. */
export async function isInOutbox(q: Queryable, job: OutboxJob): Promise<boolean> {
  if (Date.now() < missingUntil) return false;
  try {
    return rowsOf(await q.execute(sql`SELECT 1 FROM job_outbox WHERE dedupe_key = ${outboxDedupeKey(job)}`)).length > 0;
  } catch (error) {
    if (isMissingTable(error)) missingUntil = Date.now() + MISSING_TABLE_BACKOFF_MS;
    else logServerError("integration", "outbox read failed", { kind: job.kind }, error);
    return false;
  }
}

type RawRow = {
  id: string;
  kind: string;
  ref_id: string;
  seller_id: string | null;
  store_id: string | null;
  payload: Record<string, unknown>;
  attempts: number;
  claims: number;
};

const RETURNED = sql.raw("o.id, o.kind, o.ref_id, o.seller_id, o.store_id, o.payload, o.attempts, o.claims");

const toRow = (row: RawRow): ClaimedOutboxRow => ({
  id: row.id,
  kind: row.kind,
  refId: row.ref_id,
  sellerId: row.seller_id,
  storeId: row.store_id,
  payload: row.payload ?? {},
  attempts: Number(row.attempts),
  claims: Number(row.claims),
});

/**
 * Takes due rows, oldest first; two runners never get the same one. `running`
 * when the caller does the work now, `queued` when it hands the row to a queue
 * whose worker calls `startOutbox`. `only` / `except` name kinds, so one full
 * queue never holds up another's work.
 */
export async function claimOutbox(
  q: Queryable,
  { limit = OUTBOX_CLAIM_LIMIT, as, leaseSeconds, only, except }: {
    limit?: number;
    as: "running" | "queued";
    leaseSeconds: number;
    only?: readonly string[];
    except?: readonly string[];
  },
): Promise<ClaimedOutboxRow[]> {
  const listed = (kinds: readonly string[]) => sql.join(kinds.map((kind) => sql`${kind}`), sql`, `);
  const rows = rowsOf<RawRow>(
    await q.execute(sql`
      UPDATE job_outbox o
         SET status = ${as}, claims = o.claims + 1, attempts = o.attempts + ${as === "running" ? 1 : 0},
             locked_until = now() + make_interval(secs => ${leaseSeconds})
       WHERE o.id IN (
         SELECT x.id FROM job_outbox x
          WHERE x.status = 'pending' AND x.run_at <= now()
            ${only?.length ? sql`AND x.kind IN (${listed(only)})` : sql``}
            ${except?.length ? sql`AND x.kind NOT IN (${listed(except)})` : sql``}
          ORDER BY x.run_at
          LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))}
          FOR UPDATE SKIP LOCKED
       )
      RETURNING ${RETURNED}
    `),
  );
  return rows.map(toRow);
}

/** Rows a queue wouldn't take wait again at once. */
export async function releaseOutbox(q: Queryable, claims: readonly Pick<ClaimedOutboxRow, "id" | "claims">[]): Promise<void> {
  for (const claim of claims) {
    await q.execute(sql`
      UPDATE job_outbox SET status = 'pending', locked_until = NULL
       WHERE id = ${claim.id}::uuid AND status = 'queued' AND claims = ${claim.claims}
    `);
  }
}

/** A queue's worker starts a `queued` row. Null: another worker has it, or it was taken back meanwhile. */
export async function startOutbox(
  q: Queryable,
  { id, claims, leaseSeconds }: { id: string; claims: number; leaseSeconds: number },
): Promise<ClaimedOutboxRow | null> {
  const [row] = rowsOf<RawRow>(
    await q.execute(sql`
      UPDATE job_outbox o
         SET status = 'running', attempts = o.attempts + 1, locked_until = now() + make_interval(secs => ${leaseSeconds})
       WHERE o.id = ${id}::uuid AND o.status = 'queued' AND o.claims = ${claims}
      RETURNING ${RETURNED}
    `),
  );
  return row ? toRow(row) : null;
}

/** Saves the result while the row is still this claim's; false when it no longer is. */
export async function finishOutbox(q: Queryable, claim: Pick<ClaimedOutboxRow, "id" | "claims">, outcome: OutboxOutcome): Promise<boolean> {
  const mine = sql`id = ${claim.id}::uuid AND status = 'running' AND claims = ${claim.claims}`;
  const statement =
    outcome.status === "done"
      ? sql`UPDATE job_outbox SET status = 'done', result = ${outcome.result?.slice(0, 200) ?? null}, last_error = NULL,
                                  locked_until = NULL, finished_at = now() WHERE ${mine} RETURNING id`
      : outcome.status === "retry"
        ? sql`UPDATE job_outbox SET status = 'pending', last_error = ${outcome.error.slice(0, 300)}, locked_until = NULL,
                                    run_at = now() + make_interval(secs => ${Math.max(0, outcome.delaySeconds)}) WHERE ${mine} RETURNING id`
        : sql`UPDATE job_outbox SET status = 'failed', last_error = ${outcome.error.slice(0, 300)}, locked_until = NULL,
                                    finished_at = now() WHERE ${mine} RETURNING id`;
  return rowsOf(await q.execute(statement)).length > 0;
}

/**
 * Rows whose process died, or that a wiped queue forgot, wait again. The runner
 * fails the ones out of tries. `run_at` stays, so a row that keeps coming back
 * keeps its place and its age, and the health check sees it.
 */
export async function reclaimStaleOutbox(q: Queryable): Promise<number> {
  return rowsOf(
    await q.execute(sql`
      UPDATE job_outbox
         SET status = 'pending', locked_until = NULL,
             last_error = CASE WHEN status = 'running' THEN 'interrupted' ELSE last_error END
       WHERE status IN ('queued', 'running') AND locked_until < now()
      RETURNING id
    `),
  ).length;
}

/** A failed row gets a fresh set of tries (Admin's Retry). */
export async function retryFailedOutbox(q: Queryable, id: string): Promise<{ kind: string; refId: string; storeId: string | null } | null> {
  const [row] = rowsOf<{ kind: string; ref_id: string; store_id: string | null }>(
    await q.execute(sql`
      UPDATE job_outbox SET status = 'pending', attempts = 0, run_at = now(), finished_at = NULL
       WHERE id = ${id}::uuid AND status = 'failed'
      RETURNING kind, ref_id, store_id
    `),
  );
  return row ? { kind: row.kind, refId: row.ref_id, storeId: row.store_id } : null;
}

export type OutboxHealth = {
  /** False before 0219. */
  available: boolean;
  on: boolean;
  waiting: number;
  working: number;
  failed: number;
  failedLastHour: number;
  doneLastDay: number;
  /** Seconds since the oldest unfinished row was due, waiting or handed over; 0 when none is. */
  oldestDueSeconds: number;
};

const NO_OUTBOX: OutboxHealth = {
  available: false,
  on: false,
  waiting: 0,
  working: 0,
  failed: 0,
  failedLastHour: 0,
  doneLastDay: 0,
  oldestDueSeconds: 0,
};

/** Counts for Admin and the health check. */
export async function readOutboxHealth(q: Queryable): Promise<OutboxHealth> {
  try {
    const [row] = rowsOf<Record<string, unknown>>(
      await q.execute(sql`
        SELECT count(*) FILTER (WHERE status = 'pending') AS waiting,
               count(*) FILTER (WHERE status IN ('queued', 'running')) AS working,
               count(*) FILTER (WHERE status = 'failed') AS failed,
               count(*) FILTER (WHERE status = 'failed' AND finished_at > now() - interval '1 hour') AS failed_hour,
               count(*) FILTER (WHERE status = 'done' AND finished_at > now() - interval '1 day') AS done_day,
               coalesce(extract(epoch FROM now() - min(run_at) FILTER (WHERE status IN ('pending', 'queued', 'running') AND run_at <= now())), 0) AS oldest
          FROM job_outbox
      `),
    );
    return {
      available: true,
      on: await outboxIsOn(q),
      waiting: Number(row?.waiting ?? 0),
      working: Number(row?.working ?? 0),
      failed: Number(row?.failed ?? 0),
      failedLastHour: Number(row?.failed_hour ?? 0),
      doneLastDay: Number(row?.done_day ?? 0),
      oldestDueSeconds: Math.max(0, Math.round(Number(row?.oldest ?? 0))),
    };
  } catch (error) {
    if (isMissingTable(error)) return NO_OUTBOX;
    throw error;
  }
}

/** Deletes rows finished more than 30 days ago, a batch per call; nothing before 0219. */
export async function purgeFinishedOutbox(q: Queryable, limit = 5_000): Promise<number> {
  try {
    return rowsOf(
      await q.execute(sql`
        DELETE FROM job_outbox WHERE id IN (
          SELECT id FROM job_outbox
           WHERE finished_at < now() - make_interval(days => ${OUTBOX_RETENTION_DAYS})
           ORDER BY finished_at LIMIT ${limit}
        ) RETURNING id
      `),
    ).length;
  } catch (error) {
    if (isMissingTable(error)) return 0;
    throw error;
  }
}

export { isMissingTable as isMissingOutboxTable };

/** Test seam: the switch for this process only, so a suite never flips the row other suites read. Null reads the row. */
export function setOutboxSwitchForTests(on: boolean | null): void {
  switchForTests = on;
}

/** Test seam: forget that the table was missing. */
export function resetOutboxBackoffForTests(): void {
  missingUntil = 0;
}
