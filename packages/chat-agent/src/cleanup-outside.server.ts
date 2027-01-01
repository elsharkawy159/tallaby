import { db, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { getServiceClient } from "@workspace/db/supabase/service";
import { isSwitchOn } from "@workspace/lib/stores/switches/server";
import { GRACE_DAYS } from "./accounts/chat-plans.lib";
import { KEEP_DATA_DAYS } from "./billing/chat-payments.server";

/** The daily job's part for outside websites (F-206f): the data of ended accounts, and images nobody uses. */

const ACCOUNTS_AT_ONCE = 100;

/**
 * Deletes the websites, with everything the chat knew and every chat, of accounts
 * that stopped 30 days ago. The account stays: what it bought, and that its trial
 * was used. One that is paying right now is left alone. Only while the switch is
 * on: the emails that warn about it go out only then.
 */
export async function deleteEndedData(): Promise<number> {
  if (!(await isSwitchOn("tallaby_chat_external"))) return 0;
  const rows = await db.execute(sql`
    WITH ended AS (
      SELECT a.id FROM public.chat_accounts a
      WHERE a.user_id IS NOT NULL
        AND CASE WHEN a.plan IS NULL THEN a.trial_ends_at ELSE a.paid_until + make_interval(days => ${GRACE_DAYS}) END < now() - make_interval(days => ${KEEP_DATA_DAYS})
        AND EXISTS (SELECT 1 FROM public.chat_sites s WHERE s.account_id = a.id)
        AND NOT EXISTS (
          SELECT 1 FROM public.chat_payments p
          WHERE p.account_id = a.id AND p.state IN ('pending', 'processing', 'failed') AND p.created_at > now() - interval '3 days'
        )
      LIMIT ${ACCOUNTS_AT_ONCE}
      FOR NO KEY UPDATE OF a SKIP LOCKED
    )
    DELETE FROM public.chat_sites s USING ended WHERE s.account_id = ended.id RETURNING s.id`);
  return rows.length;
}

type Listed = { name: string; created_at?: string | null };
export type ImageStore = {
  list: (folder: string, options: { limit: number; offset: number }) => Promise<{ data: Listed[] | null; error: unknown }>;
  remove: (paths: string[]) => Promise<{ error: unknown }>;
};

const PAGE = 500;
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const IMAGE = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\.(?:png|jpg|webp)$/;
const DAY_MS = 86_400_000;

async function listAll(store: ImageStore, folder: string): Promise<Listed[]> {
  const all: Listed[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await store.list(folder, { limit: PAGE, offset });
    if (error || !data) throw new Error("store_chat: images not listed", { cause: error });
    all.push(...data);
    if (data.length < PAGE) return all;
  }
}

/** Button images that were replaced, never saved, or whose website is gone. Only files that `saveChatImage` made, a day old or more. */
export async function deleteUnusedImages(store: ImageStore = getServiceClient().storage.from("sellers"), now = Date.now()): Promise<number> {
  let deleted = 0;
  for (const { name: site } of await listAll(store, "chat")) {
    if (!UUID.test(site)) continue;
    const old = (await listAll(store, `chat/${site}`)).filter(({ name, created_at }) => IMAGE.test(name) && created_at && now - Date.parse(created_at) > DAY_MS);
    if (!old.length) continue;
    // Read after the list, so an image saved meanwhile counts as used.
    const [used] = await db.execute<{ image: string | null }>(sql`SELECT config->>'image' AS image FROM public.store_chat_settings WHERE site_id = ${site}`);
    const unused = old.map(({ name }) => `chat/${site}/${name}`).filter((path) => path !== used?.image);
    if (!unused.length) continue;
    const { error } = await store.remove(unused);
    if (error) throw new Error("store_chat: images not deleted", { cause: error });
    deleted += unused.length;
  }
  return deleted;
}

/** One that fails is logged and waits for tomorrow, so the rest of the job still runs. */
export async function orZero(what: string, work: () => Promise<number>): Promise<number> {
  try {
    return await work();
  } catch (error) {
    logServerError("store-chat", `${what} failed`, {}, error);
    return 0;
  }
}
