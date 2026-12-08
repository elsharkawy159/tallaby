import { db, sql } from "@workspace/db";

/**
 * Deletes Tallaby Mate questions older than 90 days (0204 `mate_questions`,
 * docs/plans/tallaby-mate.md §5.4 and §8). Run daily by the dashboard cron
 * `/api/cron/mate-questions-cleanup`. Deletes in batches of
 * MATE_CLEANUP_BATCH rows (oldest first, through the `created_at` index), so
 * no statement locks the table for long, and stops after
 * MATE_CLEANUP_MAX_BATCHES; the next day's run picks up the rest. Idempotent.
 */

export const MATE_QUESTIONS_RETENTION_DAYS = 90;
export const MATE_CLEANUP_BATCH = 5_000;
export const MATE_CLEANUP_MAX_BATCHES = 40;

/** Postgres `undefined_table`. */
const UNDEFINED_TABLE = "42P01";

function isMissingTable(error: unknown): boolean {
  let e: unknown = error;
  for (let i = 0; e && i < 4; i++) {
    if ((e as { code?: unknown }).code === UNDEFINED_TABLE) return true;
    e = (e as { cause?: unknown }).cause;
  }
  return false;
}

export type MateCleanupResult = { deleted: number; reason?: "migration_missing" };

async function deleteBatch(): Promise<number> {
  const rows = await db.execute<{ id: string }>(sql`
    DELETE FROM public.mate_questions
    WHERE id IN (
      SELECT id FROM public.mate_questions
      WHERE created_at < now() - make_interval(days => ${MATE_QUESTIONS_RETENTION_DAYS})
      ORDER BY created_at
      LIMIT ${MATE_CLEANUP_BATCH}
    )
    RETURNING id
  `);
  return rows.length;
}

export async function purgeOldMateQuestions(): Promise<MateCleanupResult> {
  let deleted = 0;
  try {
    for (let batch = 0; batch < MATE_CLEANUP_MAX_BATCHES; batch++) {
      const count = await deleteBatch();
      deleted += count;
      if (count < MATE_CLEANUP_BATCH) break;
    }
    return { deleted };
  } catch (error) {
    // Before 0204 is applied there is nothing to clean.
    if (deleted === 0 && isMissingTable(error)) return { deleted: 0, reason: "migration_missing" };
    throw error;
  }
}
