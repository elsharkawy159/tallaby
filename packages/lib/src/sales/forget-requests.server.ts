/** Emptying what employees and admins wrote about merchants in requests and cases (ROADMAP.md F-202d, 0261, 0263). Server-only. */
import { sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import type { SQL } from "drizzle-orm";
import { withoutValues, type Queryable, type Tx } from "./access.server";
import { phoneKeySql } from "./cases.server";
import { REQUEST_DETAILS_DAYS, REQUEST_OPEN_DAYS } from "./requests.lib";
import { dailyStep, sideSave } from "./side-save.server";

/** In place of an admin's words about a merchant who is gone. Never empty: a reason for a double reward is the approval itself (ruling L-42). */
const REMOVED = "[removed]";
/** What the employee typed. The answer stays until the request leaves their list: without it they would see that there was such a merchant (ruling L-33). */
const EMPTY = sql`merchant = NULL, merchant_key = NULL, reason = NULL, forgotten_at = coalesce(forgotten_at, now())`;
const daysAgo = (days: number) => sql`now() - make_interval(days => ${days})`;

/**
 * Empties every text about the merchants `which` (`s`), a query for each table: the requests
 * decided about them, or naming them by something only they have; why a case about them was
 * decided; why a claim to them was, or why they were moved or reward two people; and why a credit for them was given or taken back. That it was
 * decided, by whom and when, stays. An open request is then no case any more. A
 * contact email or phone that somebody else has too names nobody.
 *
 * The names are worked out once (MATERIALIZED), then the requests are matched to them: looked up
 * for each request, 2,000 of them took minutes.
 */
const forgetting = (which: SQL) => ({
  requests: sql`
    WITH gone AS MATERIALIZED (
      SELECT s.id, s.subdomain, lower(s.support_email) AS email, ${phoneKeySql(sql`s.support_phone`)} AS phone FROM sellers s WHERE ${which}),
    names AS MATERIALIZED (
      SELECT lower(u.email) AS name FROM gone JOIN users u ON u.id = gone.id
      UNION SELECT lower(au.email) FROM gone JOIN auth.users au ON au.id = gone.id
      UNION SELECT subdomain FROM gone
      UNION SELECT st.subdomain FROM gone JOIN stores st ON st.seller_id = gone.id
      UNION SELECT own.domain FROM gone JOIN seller_custom_domains own ON own.seller_id = gone.id
      UNION (SELECT lower(one.support_email) FROM sellers one WHERE lower(one.support_email) IN (SELECT email FROM gone) GROUP BY 1 HAVING count(*) = 1
             EXCEPT SELECT lower(other.email) FROM auth.users other JOIN gone ON gone.email = lower(other.email) AND gone.id <> other.id)
      UNION SELECT ${phoneKeySql(sql`one.support_phone`)} FROM sellers one WHERE ${phoneKeySql(sql`one.support_phone`)} IN (SELECT phone FROM gone) GROUP BY 1 HAVING count(*) = 1)
    UPDATE sales_merchant_requests SET ${EMPTY}
     WHERE forgotten_at IS NULL AND (merchant_account_id IN (SELECT id FROM gone) OR merchant_key IN (SELECT name FROM names WHERE name IS NOT NULL))`,
  decisions: sql`UPDATE sales_case_decisions d SET reason = NULL FROM sellers s WHERE ${which} AND d.merchant_account_id = s.id AND d.reason IS NOT NULL`,
  // NULL stays NULL: nothing was decided.
  claims: sql`
    UPDATE merchant_acquisitions a
       SET conflict_decision_reason = CASE WHEN a.conflict_decision_reason IS NOT NULL THEN ${REMOVED} END, double_reward_reason = CASE WHEN a.double_reward_reason IS NOT NULL THEN ${REMOVED} END
      FROM sellers s WHERE ${which} AND a.merchant_account_id = s.id AND (a.conflict_decision_reason <> ${REMOVED} OR a.double_reward_reason <> ${REMOVED})`,
  moves: sql`
    UPDATE merchant_acquisition_events e
       SET reason = ${REMOVED}, double_reward_reason = CASE WHEN e.double_reward_reason IS NOT NULL THEN ${REMOVED} END
      FROM sellers s WHERE ${which} AND e.merchant_account_id = s.id AND (e.reason <> ${REMOVED} OR e.double_reward_reason <> ${REMOVED})`,
  credits: sql`UPDATE sales_credits c SET reason = ${REMOVED} FROM sellers s WHERE ${which} AND c.merchant_account_id = s.id AND c.reason <> ${REMOVED}`,
});

/** A merchant deleted their account. Runs in the transaction that records it and never stops it: `endOldRequests` repeats it every day. */
export async function forgetMerchantRequests(tx: Tx, merchantId: string): Promise<void> {
  try {
    await sideSave(tx, async (sp) => {
      for (const query of Object.values(forgetting(sql`s.id = ${merchantId}`))) await sp.execute(query);
    });
  } catch (error) {
    logServerError("sales", "a deleted merchant is still named in requests", { merchantId }, withoutValues(error));
  }
}

/** Every day: empties what still names a deleted merchant, ends requests nobody decided in time, and empties those that were decided long ago. Each by itself. False: one failed. */
export async function endOldRequests(q: Queryable): Promise<boolean> {
  const deleted = forgetting(sql`s.id IN (SELECT gone.seller_id FROM seller_account_deletions gone WHERE gone.status = 'pending')`);
  const done = [
    await dailyStep("requests for deleted merchants", () => q.execute(deleted.requests)),
    await dailyStep("decisions about deleted merchants", () => q.execute(deleted.decisions)),
    await dailyStep("claims to deleted merchants", () => q.execute(deleted.claims)),
    await dailyStep("moves of deleted merchants", () => q.execute(deleted.moves)),
    await dailyStep("credits of deleted merchants", () => q.execute(deleted.credits)),
    // Also one that was emptied before, or its employee would see it stay.
    await dailyStep("requests nobody decided", () => q.execute(sql`UPDATE sales_merchant_requests SET state = 'expired', decided_at = now(), ${EMPTY} WHERE state = 'open' AND created_at < ${daysAgo(REQUEST_OPEN_DAYS)}`)),
    await dailyStep("old answers", () => q.execute(sql`UPDATE sales_merchant_requests SET answer = NULL, ${EMPTY} WHERE decided_at < ${daysAgo(REQUEST_DETAILS_DAYS)} AND (forgotten_at IS NULL OR answer IS NOT NULL)`)),
  ];
  return !done.includes(false);
}
