/**
 * The partner's bell for a merchant whose trial ends soon (ROADMAP.md F-202d, 0254).
 * Server-only; the backend's daily job calls it.
 */
import { db, sql } from "@workspace/db";
import { trialEndSql } from "../billing/order-lock.server";
import { merchantNameSql } from "../referrals/referrals.server";
import { ringPartner } from "./bell.server";

/** A new trial lasts 3 days (`ORDER_GRACE_DAYS_NEW`), so never on the day they sign up. */
const DAYS_BEFORE = 2;
const PAGE = 100;

/**
 * Rings once for each merchant who never paid and whose trial ends in the next 2 days, so a
 * day the job missed is caught up. Only merchants that count, and partners who can still
 * earn from them. Safe to repeat: the bell's key is the merchant. Returns how many it rang.
 */
export async function ringEndingTrials(page: number = PAGE): Promise<number> {
  const endsAt = trialEndSql(sql`r.created_at`);
  let after = "00000000-0000-0000-0000-000000000000";
  let rung = 0;
  for (;;) {
    const rows = await db.execute<{ id: string; partner_id: string; name: string | null; ends_at: string }>(sql`
      SELECT r.id, r.referred_by_seller_id AS partner_id, btrim(${merchantNameSql("r")}) AS name, ${endsAt}::text AS ends_at
        FROM sellers r
        JOIN partners p ON p.id = r.referred_by_seller_id AND p.status = 'active'
       WHERE r.id > ${after} AND r.referral_excluded_at IS NULL
         AND ${endsAt} > now() AND ${endsAt} <= now() + make_interval(days => ${DAYS_BEFORE}::int)
         AND NOT EXISTS (SELECT 1 FROM seller_wallet_top_ups t WHERE t.seller_id = r.id AND t.status = 'succeeded')
         AND NOT EXISTS (SELECT 1 FROM partner_notifications n WHERE n.partner_id = p.id AND n.dedupe_key = 'trial_ending:' || r.id)
       ORDER BY r.id
       LIMIT ${page}`);
    for (const merchant of rows) {
      await db.transaction((tx) =>
        ringPartner(tx, {
          partnerId: merchant.partner_id,
          type: "trial_ending",
          data: { merchantName: merchant.name ?? "", endsAt: new Date(merchant.ends_at).toISOString() },
          dedupeKey: `trial_ending:${merchant.id}`,
        }),
      );
      rung++;
    }
    if (rows.length < page) return rung;
    after = rows[rows.length - 1]!.id;
  }
}
