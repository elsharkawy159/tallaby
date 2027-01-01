import { db, sql } from "@workspace/db";
import { deleteEndedData, deleteUnusedImages, orZero } from "./cleanup-outside.server";

/**
 * Tallaby Chat's daily job (ROADMAP.md F-206b), run by the dashboard cron
 * `/api/cron/store-chat-cleanup`. Idempotent and in batches, so no statement
 * locks a table for long and a missed or repeated run is harmless: what one run
 * leaves, the next takes.
 */

export const CHAT_RETENTION_DAYS = 90;
/** An answer takes seconds; a reply still held after this was lost with its server. */
export const OPEN_CLAIM_MINUTES = 10;
export const CLEANUP_BATCH = 1_000;
export const CLEANUP_MAX_BATCHES = 50;

export type ChatCleanupResult = { givenBack: number; chats: number; claims: number; /** Websites of ended outside accounts. */ sites: number; images: number };

async function inBatches(run: () => Promise<number>): Promise<number> {
  let total = 0;
  for (let batch = 0; batch < CLEANUP_MAX_BATCHES; batch++) {
    const count = await run();
    total += count;
    if (count < CLEANUP_BATCH) break;
  }
  return total;
}

/** The claim and its account's count change in one statement, so a reply is given back once. */
async function giveBackLostReplies(): Promise<number> {
  const [row] = await db.execute<{ count: number }>(sql`
    WITH lost AS (
      SELECT id FROM public.store_chat_claims
      WHERE state = 'open' AND created_at < now() - make_interval(mins => ${OPEN_CLAIM_MINUTES})
      ORDER BY created_at LIMIT ${CLEANUP_BATCH}
      FOR UPDATE SKIP LOCKED
    ), returned AS (
      UPDATE public.store_chat_claims c SET state = 'returned' FROM lost WHERE c.id = lost.id
      RETURNING c.account_id, c.period
    ), counts AS (
      UPDATE public.store_chat_periods p SET used = greatest(p.used - r.replies, 0), updated_at = now()
      FROM (SELECT account_id, period, count(*)::int AS replies FROM returned GROUP BY 1, 2) r
      WHERE p.account_id = r.account_id AND p.period = r.period
    )
    SELECT count(*)::int AS count FROM returned`);
  return row?.count ?? 0;
}

/** Their messages go with them (ON DELETE CASCADE). */
async function deleteOldChats(): Promise<number> {
  const rows = await db.execute(sql`
    DELETE FROM public.store_chat_conversations WHERE id IN (
      SELECT id FROM public.store_chat_conversations
      WHERE last_message_at < now() - make_interval(days => ${CHAT_RETENTION_DAYS})
      ORDER BY last_message_at LIMIT ${CLEANUP_BATCH}
    ) RETURNING id`);
  return rows.length;
}

/** The month's count is kept in store_chat_periods; the claims only feed the last 30 days' chart. */
async function deleteOldClaims(): Promise<number> {
  const rows = await db.execute(sql`
    DELETE FROM public.store_chat_claims WHERE id IN (
      SELECT id FROM public.store_chat_claims
      WHERE state <> 'open' AND created_at < now() - make_interval(days => ${CHAT_RETENTION_DAYS})
      LIMIT ${CLEANUP_BATCH}
    ) RETURNING id`);
  return rows.length;
}

export async function cleanUpStoreChat(): Promise<ChatCleanupResult> {
  const givenBack = await inBatches(giveBackLostReplies);
  const chats = await inBatches(deleteOldChats);
  const claims = await inBatches(deleteOldClaims);
  const sites = await orZero("deleting ended accounts' data", deleteEndedData);
  return { givenBack, chats, claims, sites, images: await orZero("deleting unused images", deleteUnusedImages) };
}
