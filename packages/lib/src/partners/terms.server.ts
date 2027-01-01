/**
 * Each partner's own percentage and months (ROADMAP.md F-202d, 0264). Server-only.
 *
 * `partner_terms` keeps every change an admin made, and a payment reads the one it was
 * started under, so a later change never touches it. No row: the program's own terms.
 */
import { db, desc, eq, partnerTerms, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { REFERRAL_EARN_MONTHS, REFERRAL_RATE_PERCENT } from "../referrals/referrals.lib";
import { DEFAULT_PARTNER_TERMS, type PartnerTerms } from "./partners.lib";

type Queryable = Parameters<Parameters<typeof db.transaction>[0]>[0] | typeof db;

/**
 * `percent` and `months` of a merchant's payment started at `at`, always one row: the
 * newest change saved by then that is for all merchants, or that the merchant signed up after.
 * `merchant` is the alias of `sellers` in the query around it, written in code and never input.
 * Everything that asks what a partner earns reads it from here.
 */
export const merchantTermsSql = (merchant: "sellers" | "r", at: SQL) => {
  const column = (name: string) => sql.raw(`${merchant}.${name}`);
  return sql`(
    SELECT coalesce(own.percent, ${REFERRAL_RATE_PERCENT}::int) AS percent, coalesce(own.months, ${REFERRAL_EARN_MONTHS}::int) AS months
    FROM (VALUES (1)) AS always LEFT JOIN LATERAL (
      SELECT pt.percent, pt.months FROM partner_terms pt
      WHERE pt.partner_id = ${column("referred_by_seller_id")} AND pt.effective_from <= ${at}
        AND (pt.applies_to = 'all' OR pt.effective_from <= coalesce(${column("referred_at")}, ${column("created_at")}))
      ORDER BY pt.effective_from DESC
      LIMIT 1
    ) own ON true
  )`;
};

/** What a merchant who signs up now brings their partner. */
export async function getPartnerTerms(partnerId: string, q: Queryable = db): Promise<PartnerTerms> {
  const [newest] = await q
    .select({ percent: partnerTerms.percent, months: partnerTerms.months })
    .from(partnerTerms)
    .where(eq(partnerTerms.partnerId, partnerId))
    .orderBy(desc(partnerTerms.effectiveFrom))
    .limit(1);
  return newest ?? DEFAULT_PARTNER_TERMS;
}
