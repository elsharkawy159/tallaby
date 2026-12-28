import { db, sql } from "@workspace/db";

/**
 * Deletes AI messages older than 90 days (0225 `ai_messages`, ROADMAP.md
 * F-187). Run daily by the dashboard cron `/api/cron/ai-messages-cleanup`, in
 * batches (oldest first, through the `created_at` index), as Mate's questions
 * are (`mate-cleanup.server.ts`). Idempotent; the next run picks up the rest.
 */

export const AI_MESSAGES_RETENTION_DAYS = 90;
export const AI_MESSAGES_CLEANUP_BATCH = 5_000;
export const AI_MESSAGES_CLEANUP_MAX_BATCHES = 40;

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

export type AiMessagesCleanupResult = { deleted: number; reason?: "migration_missing" };

async function deleteBatch(): Promise<number> {
  const rows = await db.execute<{ id: string }>(sql`
    DELETE FROM public.ai_messages
    WHERE id IN (
      SELECT id FROM public.ai_messages
      WHERE created_at < now() - make_interval(days => ${AI_MESSAGES_RETENTION_DAYS})
      ORDER BY created_at
      LIMIT ${AI_MESSAGES_CLEANUP_BATCH}
    )
    RETURNING id
  `);
  return rows.length;
}

export async function purgeOldAiMessages(): Promise<AiMessagesCleanupResult> {
  let deleted = 0;
  try {
    for (let batch = 0; batch < AI_MESSAGES_CLEANUP_MAX_BATCHES; batch++) {
      const count = await deleteBatch();
      deleted += count;
      if (count < AI_MESSAGES_CLEANUP_BATCH) break;
    }
    return { deleted };
  } catch (error) {
    // Before 0225 is applied there is nothing to clean.
    if (deleted === 0 && isMissingTable(error)) return { deleted: 0, reason: "migration_missing" };
    throw error;
  }
}
