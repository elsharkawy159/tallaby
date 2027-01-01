/** Emptying what employees and admins wrote about merchants in requests and cases (ROADMAP.md F-202d, 0261, 0263). Server-only. */
import { sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import type { SQL } from "drizzle-orm";
import { withoutValues, type Queryable, type Tx } from "./access.server";
import { phoneKeySql } from "./cases.server";
import { REQUEST_DETAILS_DAYS, REQUEST_OPEN_DAYS } from "./requests.lib";
import { sideSave } from "./side-save.server";

/** What the employee typed. The answer stays until the request leaves their list: without it they would see that there was such a merchant (ruling L-33). */
const EMPTY = sql`merchant = NULL, merchant_key = NULL, reason = NULL, forgotten_at = coalesce(forgotten_at, now())`;
const daysAgo = (days: number) => sql`now() - make_interval(days => ${days})`;

/**
 * Every text about the merchants `which` (`s`): of the requests decided about them, or naming
 * them by something only they have, and why a case about them was decided. An open request is
 * then no case any more. A contact email or phone that somebody else has too names nobody.
 */
async function forgetMerchants(q: Queryable, which: SQL): Promise<void> {
  await q.execute(sql`
    UPDATE sales_merchant_requests r SET ${EMPTY}
      FROM sellers s
     WHERE ${which} AND r.forgotten_at IS NULL
       AND (r.merchant_account_id = s.id OR r.merchant_key IN (
         SELECT lower(u.email) FROM users u WHERE u.id = s.id
         UNION ALL SELECT lower(au.email) FROM auth.users au WHERE au.id = s.id
         UNION ALL SELECT s.subdomain
         UNION ALL SELECT st.subdomain FROM stores st WHERE st.seller_id = s.id
         UNION ALL SELECT own.domain FROM seller_custom_domains own WHERE own.seller_id = s.id
         UNION ALL SELECT lower(s.support_email)
                    WHERE NOT EXISTS (SELECT 1 FROM sellers other WHERE other.id <> s.id AND lower(other.support_email) = lower(s.support_email))
                      AND NOT EXISTS (SELECT 1 FROM auth.users other WHERE other.id <> s.id AND lower(other.email) = lower(s.support_email))
         UNION ALL SELECT ${phoneKeySql(sql`s.support_phone`)}
                    WHERE NOT EXISTS (SELECT 1 FROM sellers other WHERE other.id <> s.id AND ${phoneKeySql(sql`other.support_phone`)} = ${phoneKeySql(sql`s.support_phone`)})))`);
  await q.execute(sql`UPDATE sales_case_decisions d SET reason = NULL FROM sellers s WHERE ${which} AND d.merchant_account_id = s.id AND d.reason IS NOT NULL`);
}

/** A merchant deleted their account. Runs in the transaction that records it and never stops it: `endOldRequests` repeats it every day. */
export async function forgetMerchantRequests(tx: Tx, merchantId: string): Promise<void> {
  try {
    await sideSave(tx, (sp) => forgetMerchants(sp, sql`s.id = ${merchantId}`));
  } catch (error) {
    logServerError("sales", "a deleted merchant is still named in requests", { merchantId }, withoutValues(error));
  }
}

/** Every day: empties what still names a deleted merchant, ends requests nobody decided in time, and empties those that were decided long ago. */
export async function endOldRequests(q: Queryable): Promise<void> {
  await forgetMerchants(q, sql`s.id IN (SELECT gone.seller_id FROM seller_account_deletions gone WHERE gone.status = 'pending')`);
  // Also one that was emptied before, or its employee would see it stay.
  await q.execute(sql`UPDATE sales_merchant_requests SET state = 'expired', decided_at = now(), ${EMPTY} WHERE state = 'open' AND created_at < ${daysAgo(REQUEST_OPEN_DAYS)}`);
  await q.execute(sql`UPDATE sales_merchant_requests SET answer = NULL, ${EMPTY} WHERE decided_at < ${daysAgo(REQUEST_DETAILS_DAYS)} AND (forgotten_at IS NULL OR answer IS NOT NULL)`);
}
