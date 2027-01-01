/** Emptying what employees typed when they asked for a merchant (ROADMAP.md F-202d, 0261). Server-only. */
import { sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import type { SQL } from "drizzle-orm";
import { withoutValues, type Queryable, type Tx } from "./access.server";
import { REQUEST_DETAILS_DAYS } from "./requests.lib";
import { sideSave } from "./side-save.server";

const EMPTY = sql`SET merchant = NULL, merchant_key = NULL, reason = NULL, answer = NULL, forgotten_at = now()`;

/** Every request about the merchants `s`: the one it was decided about, or the one its email or address names. An open one is then no case any more. */
const forgetRequests = (q: Queryable, which: SQL) =>
  q.execute(sql`
    UPDATE sales_merchant_requests r ${EMPTY}
      FROM sellers s
     WHERE ${which} AND r.forgotten_at IS NULL
       AND (r.merchant_account_id = s.id OR r.merchant_key IN (
         SELECT lower(s.support_email)
         UNION ALL SELECT lower(u.email) FROM users u WHERE u.id = s.id
         UNION ALL SELECT lower(au.email) FROM auth.users au WHERE au.id = s.id
         UNION ALL SELECT s.subdomain
         UNION ALL SELECT st.subdomain FROM stores st WHERE st.seller_id = s.id
         UNION ALL SELECT own.domain FROM seller_custom_domains own WHERE own.seller_id = s.id))`);

/** A merchant deleted their account. Runs in the transaction that records it and never stops it: `forgetOldRequests` repeats it every day. */
export async function forgetMerchantRequests(tx: Tx, merchantId: string): Promise<void> {
  try {
    await sideSave(tx, (sp) => forgetRequests(sp, sql`s.id = ${merchantId}`));
  } catch (error) {
    logServerError("sales", "a deleted merchant is still named in requests", { merchantId }, withoutValues(error));
  }
}

/** Every day: what a deleted merchant's requests still say, and all that were decided 90 days ago. */
export async function forgetOldRequests(q: Queryable): Promise<void> {
  await forgetRequests(q, sql`s.id IN (SELECT gone.seller_id FROM seller_account_deletions gone WHERE gone.status = 'pending')`);
  await q.execute(sql`UPDATE sales_merchant_requests ${EMPTY} WHERE forgotten_at IS NULL AND decided_at < now() - make_interval(days => ${REQUEST_DETAILS_DAYS})`);
}
