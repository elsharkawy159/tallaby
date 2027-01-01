/**
 * Each partner's own percentage and months (ROADMAP.md F-202d, 0264). Server-only.
 *
 * `partner_terms` keeps every change an admin made, and a payment reads the one it was
 * started under, so a later change never touches it. No row: the program's own terms.
 */
import { and, db, desc, eq, partnerTerms, sql } from "@workspace/db";
import type { SQL, SQLWrapper } from "drizzle-orm";
import { REFERRAL_EARN_MONTHS, REFERRAL_RATE_PERCENT } from "../referrals/referrals.lib";
import { DEFAULT_PARTNER_TERMS, type PartnerTerms, type TermsAppliesTo } from "./partners.lib";

type Queryable = Parameters<Parameters<typeof db.transaction>[0]>[0] | typeof db;
/** What may be read of a change. Never the note or the admin. */
const termsColumns = () => ({ percent: partnerTerms.percent, months: partnerTerms.months, appliesTo: partnerTerms.appliesTo, effectiveFrom: partnerTerms.effectiveFrom });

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

/** How long a top-up that waits is taken as one that may still be confirmed. An older one is a checkout somebody left. */
const WAITING_TOP_UP_DAYS = 30;

/** Whether the merchant has a top-up that waits and was started in their earning time: confirmed later, it still earns the partner a commission. */
export const waitingTopUpEarns = (merchant: "sellers" | "r") => {
  const column = (name: string) => sql.raw(`${merchant}.${name}`);
  return sql<boolean>`EXISTS (
    SELECT 1 FROM seller_wallet_top_ups waits
    WHERE waits.seller_id = ${column("id")} AND waits.status = 'pending' AND waits.created_at > now() - make_interval(days => ${WAITING_TOP_UP_DAYS}::int)
      AND waits.created_at < coalesce(${column("referred_at")}, ${column("created_at")})
        + make_interval(months => (SELECT own.months FROM ${merchantTermsSql(merchant, sql`waits.created_at`)} own)))`;
};

/**
 * The newest change of a partner's terms, or no row: what a merchant who signs up now brings.
 * The one place that says which is the newest. `partner` is an id, or the partner's column in
 * a query around it (`LEFT JOIN LATERAL`). Never the note or the admin.
 */
export const newestTerms = (partner: string | SQLWrapper, q: Queryable = db) =>
  q
    .select(termsColumns())
    .from(partnerTerms)
    .where(eq(partnerTerms.partnerId, partner))
    .orderBy(desc(partnerTerms.effectiveFrom))
    .limit(1);

/** What a merchant who signs up now brings their partner. */
export async function getPartnerTerms(partnerId: string, q: Queryable = db): Promise<PartnerTerms> {
  const [newest] = await newestTerms(partnerId, q);
  return newest ? { percent: newest.percent, months: newest.months } : DEFAULT_PARTNER_TERMS;
}

/** `current`: a change for all merchants, after which new ones got other terms. */
export type TermsChange = PartnerTerms & { who: TermsAppliesTo | "current"; effectiveFrom: string };

/**
 * What changed in the last 30 days and still holds: /earn tells the seller, who may never open
 * their partner bell. The newest change, and when that one is only for new merchants, also the
 * newest for the current ones. The older one first.
 */
export async function getRecentTermsChanges(partnerId: string, q: Queryable = db): Promise<TermsChange[]> {
  const changes = await q
    .select(termsColumns())
    .from(partnerTerms)
    .where(and(eq(partnerTerms.partnerId, partnerId), sql`${partnerTerms.effectiveFrom} > now() - interval '30 days'`))
    .orderBy(desc(partnerTerms.effectiveFrom));
  const told = ({ percent, months, effectiveFrom }: (typeof changes)[number], who: TermsChange["who"]): TermsChange => ({ percent, months, effectiveFrom, who });
  const newest = changes[0];
  const forAll = changes.find(({ appliesTo }) => appliesTo === "all");
  if (!newest) return [];
  if (newest === forAll) return [told(newest, "all")];
  return [...(forAll ? [told(forAll, "current")] : []), told(newest, "new")];
}
