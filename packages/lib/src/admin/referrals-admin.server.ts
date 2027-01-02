/**
 * Admin › Partners (ROADMAP.md F-37 and F-202a, 0117 and 0242). Server-only.
 *
 * Admins check partners' IDs, pay or reject withdrawal requests (with the
 * transfer reference or a reason), suspend and reopen partners, set a partner's
 * own percentage and months (F-202d, 0264), and cancel the
 * commissions of a fake merchant or one of them (an older EGP 100 sign-up bonus
 * too, 0168). `relockReferrer` is dormant: withdrawals need no unlock since
 * 2026-11-12. No wallet is touched.
 *
 * Each change checks the admin and is guarded by the state it expects, in one
 * transaction with its admin_audit_log row. That row names the partner and no
 * seller: a row with a seller is deleted with that seller.
 */
import { and, asc, db, desc, eq, inArray, or, partnerIdentities, partners, partnerTerms, referralCommissions, referralPayouts, sellers, sql, users } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { z } from "zod";
import { ringPartner } from "../partners/bell.server";
import { getIdentityState } from "../partners/identity.server";
import { getPartnerBalance } from "../partners/money.server";
import {
  DEFAULT_PARTNER_TERMS,
  rewardBothSchema,
  termsChangeSchema,
  termsPreviewSchema,
  type IdentityState,
  type PartnerStatus,
  type PartnerTerms,
  type TermsAppliesTo,
} from "../partners/partners.lib";
import { lockPartner } from "../partners/partners.server";
import { getPartnerTerms, merchantTermsSql, newestTerms, waitingTopUpEarns } from "../partners/terms.server";
import { fromPiastres, payoutRequestSchema, toPiastres, type PayoutDestination } from "../referrals/referrals.lib";
import { getReferralCounts, notifyPayoutDecision } from "../referrals/referrals.server";
import { lockTeam } from "../sales/access.server";
import { atLeast } from "../sales/input.lib";
import { approveDoubleReward } from "../sales/origin.server";
import { revisionOf } from "../sales/revision.server";
import { likePattern } from "./saas.lib";
import { holderMatchesLegalName } from "../tallaby-pay/payouts.lib";
import { ADMIN_REASON_MAX, ADMIN_REASON_MIN, type AdminResult } from "./admin.lib";
import { AdminActorError, assertAdminActor, writeAdminAudit, type Queryable } from "./guard.server";

export type ReferralAdminError = "not_admin" | "invalid_input" | "not_found" | "already_reviewed" | "changed" | "no_login" | "own_account" | "invalid_terms" | "closed" | "no_change" | "already_saved" | "reward_both" | "own_team";

export const REFERRAL_ADMIN_ERROR_MESSAGES: Record<ReferralAdminError | "generic", string> = {
  not_admin: "You don't have permission to manage partners.",
  invalid_input: "Check the form: a reference or a reason (at least 3 characters) is required.",
  not_found: "This record no longer exists.",
  already_reviewed: "This was already handled by someone else.",
  changed: "This ID was already checked, or the partner sent a new one. Nothing was changed. Look at the list again.",
  own_account: "This is your own partner account. Another admin must decide.",
  no_login: "This partner's login was deleted, so the account can't be opened again.",
  invalid_terms: "Check the form: a whole percentage from 1 to 100, whole months from 1 to 120, and a note of at least 3 characters.",
  closed: "This partner's account is closed. Open it again first.",
  no_change: "This partner already has these terms. Nothing was saved.",
  already_saved: "This form was already saved with other numbers. Reload the page to see them.",
  reward_both: "Nothing was saved: this partner would earn again from merchants that also count for an employee, and not from the ones you saw. Open this again and check how many there are now.",
  own_team: "Nothing was saved: one of these merchants counts for you or your team. Another admin must decide.",
  generic: "Something went wrong. Try again.",
};

class ReferralAdminFailure extends Error {
  constructor(readonly code: ReferralAdminError) {
    super(code);
  }
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function run<T>(fn: () => Promise<T>): Promise<AdminResult<T, ReferralAdminError>> {
  try {
    return { success: true, data: await fn() };
  } catch (error) {
    if (error instanceof AdminActorError) return { success: false, error: "not_admin" };
    if (error instanceof ReferralAdminFailure) return { success: false, error: error.code };
    throw error;
  }
}

const reason = z.string().trim().max(ADMIN_REASON_MAX).refine(atLeast(ADMIN_REASON_MIN));

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/** The last 10 digits of a phone, to compare numbers written in different ways. Null when there is none. */
const phoneKey = (phone: SQL) => sql`nullif(right(regexp_replace(coalesce(${phone}, ''), '\\D', '', 'g'), 10), '')`;

/**
 * Every ID number a partner gave us, here or for Tallaby Pay, whatever was
 * decided about it. Only for comparing: never select the number from it.
 */
const PARTNER_IDS = sql`(
  SELECT partner_id, id_type, id_number FROM partner_identities
  UNION
  SELECT k.seller_id, k.id_type, k.id_number FROM tallaby_pay_kyc k JOIN partners p ON p.id = k.seller_id WHERE k.id_type = 'national_id'
)`;

/** Other partners who gave the same ID number as partner `id`. */
const sameIdCount = (id: SQL) => sql<number>`(
  SELECT count(DISTINCT other.partner_id)::int FROM ${PARTNER_IDS} mine
  JOIN ${PARTNER_IDS} other ON other.id_type = mine.id_type AND other.id_number = mine.id_number AND other.partner_id <> mine.partner_id
  WHERE mine.partner_id = ${id}
)`;

/** The merchants each partner brought, with a flag for a phone that is the partner's own or another merchant's. */
const merchantsWithPhones = (where: SQL) => sql`
  SELECT m.*, coalesce(m.phone_key IN (m.partner_phone, m.store_phone) OR count(m.phone_key) OVER (PARTITION BY m.partner_id, m.phone_key) > 1, false) AS same_phone
  FROM (
    SELECT r.*, r.referred_by_seller_id AS partner_id, ${phoneKey(sql`r.support_phone`)} AS phone_key,
      coalesce(${phoneKey(sql`p.phone`)}, '') AS partner_phone, coalesce(${phoneKey(sql`own.support_phone`)}, '') AS store_phone
    FROM sellers r
    JOIN partners p ON p.id = r.referred_by_seller_id
    LEFT JOIN sellers own ON own.id = p.id
    WHERE ${where}
  ) m`;

/** This moment, not the transaction's: a change waits for the partner's lock before it reads. */
const NOW = sql`(SELECT clock_timestamp())`;
const earnsFor = (months: SQL) => sql`${NOW} < coalesce(r.referred_at, r.created_at) + make_interval(months => ${months})`;

/** The merchants whose terms aren't their partner's newest, and whether they can still earn. */
const otherTermsMerchants = (where: SQL) => sql`
  SELECT r.id, p.id AS partner_id, terms.percent, terms.months, p.status <> 'closed' AND ${earnsFor(sql`terms.months`)} AS earning
  FROM sellers r
  JOIN partners p ON p.id = r.referred_by_seller_id
  JOIN LATERAL ${newestTerms(sql`p.id`)} own ON true
  CROSS JOIN LATERAL ${merchantTermsSql("r", NOW)} terms
  WHERE ${where} AND r.referral_excluded_at IS NULL AND (terms.percent, terms.months) <> (own.percent, own.months)`;

const egp = (value: unknown) => fromPiastres(toPiastres(String(value)));

export type AdminPartnerRow = {
  partnerId: string;
  name: string;
  code: string;
  status: PartnerStatus;
  /** When they accepted the terms. Null: a seller who brought merchants and never joined, or a closed account. */
  joinedAt: string | null;
  merchants: number;
  /** Merchants with a succeeded top-up. */
  paying: number;
  /** Visits their link ever brought (0254). */
  visits: number;
  earned: string;
  paid: string;
  /** What they can still withdraw. */
  balance: string;
  samePhone: number;
  sameId: number;
  /** What a merchant who signs up now brings them. */
  terms: PartnerTerms;
  /** Current merchants who still earn them commission under other terms. */
  othersEarning: number;
};

/**
 * Everyone who joined, brought a merchant, or was suspended or closed. Not every
 * seller with a code. `total` counts them all, also past the `limit` shown.
 * `ownTerms`: only who has other terms than the program's, now or for a merchant who still earns.
 * `search`: part of a name, a code or a phone.
 */
export async function listPartnersForAdmin(q: Queryable = db, limit = 500, ownTerms = false, search: string | null = null): Promise<{ rows: AdminPartnerRow[]; total: number }> {
  const rows = await q.execute<Record<string, string | number | null>>(sql`
    WITH merchants AS (
      SELECT m.partner_id, count(*)::int AS merchants,
        (count(*) FILTER (WHERE m.referral_excluded_at IS NULL
          AND EXISTS (SELECT 1 FROM seller_wallet_top_ups t WHERE t.seller_id = m.id AND t.status = 'succeeded')))::int AS paying,
        (count(*) FILTER (WHERE m.referral_excluded_at IS NULL AND m.same_phone))::int AS same_phone
      FROM (${merchantsWithPhones(sql`r.referred_by_seller_id IS NOT NULL`)}) m
      GROUP BY m.partner_id
    ), commissions AS (
      SELECT referrer_seller_id AS partner_id, coalesce(sum(amount) FILTER (WHERE status = 'earned'), 0) AS earned
      FROM referral_commissions GROUP BY 1
    ), payouts AS (
      SELECT referrer_seller_id AS partner_id, coalesce(sum(amount) FILTER (WHERE status = 'paid'), 0) AS paid,
        coalesce(sum(amount) FILTER (WHERE status IN ('paid', 'requested')), 0) AS out
      FROM referral_payouts GROUP BY 1
    ), visits AS (
      SELECT partner_id, sum(clicks)::int AS visits FROM partner_link_clicks GROUP BY partner_id
    ), shared_ids AS (
      SELECT a.partner_id, count(DISTINCT b.partner_id)::int AS same_id
      FROM ${PARTNER_IDS} a
      JOIN ${PARTNER_IDS} b ON b.id_type = a.id_type AND b.id_number = a.id_number AND b.partner_id <> a.partner_id
      GROUP BY a.partner_id
    ), others AS (
      SELECT partner_id, count(*)::int AS others FROM (${otherTermsMerchants(sql`true`)}) m WHERE earning GROUP BY partner_id
    )
    SELECT p.id, p.name, p.referral_code AS code, p.status, p.terms_accepted_at::text AS joined_at,
      coalesce(m.merchants, 0) AS merchants, coalesce(m.paying, 0) AS paying, coalesce(m.same_phone, 0) AS same_phone,
      coalesce(i.same_id, 0) AS same_id, coalesce(v.visits, 0) AS visits,
      coalesce(c.earned, 0)::text AS earned, coalesce(o.paid, 0)::text AS paid,
      (coalesce(c.earned, 0) - coalesce(o.out, 0) - p.forfeited)::text AS balance,
      own.percent, own.months, coalesce(t.others, 0) AS others,
      count(*) OVER ()::int AS total
    FROM partners p
    LEFT JOIN merchants m ON m.partner_id = p.id
    LEFT JOIN commissions c ON c.partner_id = p.id
    LEFT JOIN payouts o ON o.partner_id = p.id
    LEFT JOIN visits v ON v.partner_id = p.id
    LEFT JOIN shared_ids i ON i.partner_id = p.id
    LEFT JOIN others t ON t.partner_id = p.id
    LEFT JOIN LATERAL ${newestTerms(sql`p.id`)} own ON true
    WHERE (p.terms_accepted_at IS NOT NULL OR p.status <> 'active' OR m.partner_id IS NOT NULL OR c.partner_id IS NOT NULL OR o.partner_id IS NOT NULL)
      ${ownTerms ? sql`AND (t.others > 0 OR (own.percent, own.months) <> (${DEFAULT_PARTNER_TERMS.percent}::int, ${DEFAULT_PARTNER_TERMS.months}::int))` : sql``}
      ${search ? sql`AND (p.name ILIKE ${likePattern(search)} OR p.referral_code ILIKE ${likePattern(search)} OR p.phone ILIKE ${likePattern(search)})` : sql``}
    ORDER BY p.terms_accepted_at DESC NULLS LAST, p.created_at DESC
    LIMIT ${limit}
  `);
  const partnerRows = rows.map((r) => ({
    partnerId: String(r.id),
    name: String(r.name),
    code: String(r.code),
    status: r.status as PartnerStatus,
    joinedAt: r.joined_at as string | null,
    merchants: Number(r.merchants),
    paying: Number(r.paying),
    visits: Number(r.visits),
    earned: egp(r.earned),
    paid: egp(r.paid),
    balance: egp(r.balance),
    samePhone: Number(r.same_phone),
    sameId: Number(r.same_id),
    terms: r.percent === null ? DEFAULT_PARTNER_TERMS : { percent: Number(r.percent), months: Number(r.months) },
    othersEarning: Number(r.others),
  }));
  return { rows: partnerRows, total: Number(rows[0]?.total ?? 0) };
}

export type AdminPayoutRow = {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerPhone: string | null;
  partnerStatus: PartnerStatus;
  amount: string;
  method: string;
  destination: PayoutDestination | null;
  /** The account was closed and the request decided, so where the money went is gone on purpose. */
  destinationRemoved: boolean;
  /** The name on the checked ID. Null: no ID was checked, so compare the holder by hand. */
  checkedName: string | null;
  /** Whether the holder is the checked name. Null when either is missing. */
  nameMatches: boolean | null;
  /** An open request: how much the balance lacks to cover it, since commissions were cancelled after it. Null: covered. */
  missing: string | null;
  status: string;
  reference: string | null;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

/** Withdrawal requests, open ones first; or all of one partner, newest first. Full destination, so only for `canManageUsers`: admins pay from it. */
export async function listReferralPayoutsForAdmin(
  view: "open" | "done" | { partnerId: string } = "open",
  q: Queryable = db,
): Promise<AdminPayoutRow[]> {
  const rows = await q
    .select({
      payout: referralPayouts,
      partnerName: partners.name,
      partnerPhone: sql<string | null>`coalesce(${partners.phone}, ${sellers.supportPhone})`,
      partnerStatus: partners.status,
      // As getIdentityState decides it, for all rows at once.
      checkedName: sql<string | null>`coalesce(
        (SELECT i.legal_name FROM partner_identities i WHERE i.partner_id = ${partners.id} AND i.status = 'verified'),
        (SELECT k.legal_name FROM tallaby_pay_kyc k WHERE k.seller_id = ${partners.id} AND k.status = 'verified' AND k.id_type = 'national_id')
      )`,
      // As getPartnerBalance counts it: an open request is already taken off.
      available: sql<string>`(
        coalesce((SELECT sum(c.amount) FROM referral_commissions c WHERE c.referrer_seller_id = ${partners.id} AND c.status = 'earned'), 0)
        - coalesce((SELECT sum(o.amount) FROM referral_payouts o WHERE o.referrer_seller_id = ${partners.id} AND o.status IN ('paid', 'requested')), 0)
        - ${partners.forfeited}
      )::text`,
    })
    .from(referralPayouts)
    .innerJoin(partners, eq(partners.id, referralPayouts.referrerSellerId))
    .leftJoin(sellers, eq(sellers.id, referralPayouts.referrerSellerId))
    .where(
      typeof view === "object"
        ? eq(referralPayouts.referrerSellerId, view.partnerId)
        : view === "open"
          ? eq(referralPayouts.status, "requested")
          : inArray(referralPayouts.status, ["paid", "rejected"]),
    )
    .orderBy(view === "open" ? asc(referralPayouts.createdAt) : desc(view === "done" ? referralPayouts.reviewedAt : referralPayouts.createdAt))
    .limit(200);
  return rows.map(({ payout, partnerName, partnerPhone, partnerStatus, checkedName, available }) => {
    const parsed = payoutRequestSchema.safeParse(payout.destination);
    const destination = parsed.success ? parsed.data : null;
    return {
      id: payout.id,
      partnerId: payout.referrerSellerId,
      partnerName,
      partnerPhone,
      partnerStatus: partnerStatus as PartnerStatus,
      amount: payout.amount,
      method: payout.method,
      destination,
      destinationRemoved: Object.keys(payout.destination).length === 0,
      checkedName,
      nameMatches: checkedName !== null && destination ? holderMatchesLegalName(destination.holderName, checkedName) : null,
      missing: payout.status === "requested" && toPiastres(available) < 0 ? fromPiastres(-toPiastres(available)) : null,
      status: payout.status,
      reference: payout.reference,
      rejectionReason: payout.rejectionReason,
      createdAt: payout.createdAt,
      reviewedAt: payout.reviewedAt,
    };
  });
}

/** `submitted_at` to the microsecond: it names one submission, so an admin decides only on the ID they saw. */
const submission = sql<string>`to_char(${partnerIdentities.submittedAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

export type AdminIdentityRow = {
  partnerId: string;
  partnerName: string;
  legalName: string;
  idType: "national_id" | "passport";
  /** In full: only for the ID checks tab, behind `canManageUsers`. */
  idNumber: string;
  /** Hand it back with the decision. */
  submittedAt: string;
  /** Other partners who gave the same number. */
  sameIdPartners: number;
};

/** IDs waiting for a check, oldest first. */
export async function listPartnerIdentitiesForAdmin(q: Queryable = db): Promise<AdminIdentityRow[]> {
  const rows = await q
    .select({
      partnerId: partnerIdentities.partnerId,
      partnerName: partners.name,
      legalName: partnerIdentities.legalName,
      idType: partnerIdentities.idType,
      idNumber: partnerIdentities.idNumber,
      submittedAt: submission,
      sameIdPartners: sameIdCount(sql`${partnerIdentities.partnerId}`),
    })
    .from(partnerIdentities)
    .innerJoin(partners, eq(partners.id, partnerIdentities.partnerId))
    .where(eq(partnerIdentities.status, "submitted"))
    .orderBy(asc(partnerIdentities.submittedAt))
    .limit(200);
  return rows.map((row) => ({ ...row, idType: row.idType as AdminIdentityRow["idType"] }));
}

export type AdminMerchantRow = {
  merchantAccountId: string;
  name: string;
  phone: string | null;
  signedUpAt: string | null;
  stores: number;
  /** Null once the account is deleted: its top-ups went with it. */
  toppedUp: string | null;
  commission: string;
  reversed: string;
  excludedAt: string | null;
  samePhone: boolean;
  /** Their account is gone; the commissions they brought stay. */
  deleted: boolean;
  /** Their terms, when they aren't the partner's newest. `earning`: what they pay now still earns. */
  otherTerms: (PartnerTerms & { earning: boolean }) | null;
};

export type AdminCommissionRow = {
  id: string;
  merchantName: string | null;
  amount: string;
  topUpAmount: string;
  kind: string;
  status: string;
  reversalReason: string | null;
  createdAt: string;
};

/** One change of a partner's terms. Only for admins: the partner reads neither the note nor who made it. */
export type AdminTermsRow = {
  id: string;
  percent: number;
  months: number;
  appliesTo: TermsAppliesTo;
  effectiveFrom: string;
  /** Null: the admin's login is gone. */
  adminName: string | null;
  note: string;
};

export type AdminPartnerDetail = {
  partnerId: string;
  name: string;
  phone: string | null;
  code: string;
  status: PartnerStatus;
  statusReason: string | null;
  joinedAt: string | null;
  hasStore: boolean;
  /** False: the login was deleted, so a closed account can't be opened again. */
  hasLogin: boolean;
  identity: IdentityState;
  sameId: number;
  balance: { earned: string; paid: string; requested: string; forfeited: string; available: string };
  counts: { referred: number; qualified: number };
  /** What a merchant who signs up now brings them. */
  terms: PartnerTerms;
  /** Newest first. Empty: always the program's own terms. */
  termsHistory: AdminTermsRow[];
  /** Current merchants who still earn them commission under other terms, also past the merchants shown. */
  othersEarning: number;
  merchants: AdminMerchantRow[];
  /** The latest `ADMIN_COMMISSIONS_SHOWN`. */
  commissions: AdminCommissionRow[];
};

export const ADMIN_COMMISSIONS_SHOWN = 200;

export async function getPartnerDetailForAdmin(partnerId: string, q: Queryable = db): Promise<AdminPartnerDetail | null> {
  const [partner] = await q
    .select({
      name: partners.name,
      phone: sql<string | null>`coalesce(${partners.phone}, ${sellers.supportPhone})`,
      code: partners.referralCode,
      status: partners.status,
      statusReason: partners.statusReason,
      joinedAt: partners.termsAcceptedAt,
      sellerId: sellers.id,
      loginId: users.id,
      sameId: sameIdCount(sql`${partners.id}`),
    })
    .from(partners)
    .leftJoin(sellers, eq(sellers.id, partners.id))
    .leftJoin(users, eq(users.id, partners.id))
    .where(eq(partners.id, partnerId))
    .limit(1);
  if (!partner) return null;
  const [counts, balance, identity, merchants, commissions, terms, termsHistory] = await Promise.all([
    getReferralCounts(q, partnerId),
    getPartnerBalance(q, partnerId),
    getIdentityState(q, partnerId),
    q.execute<Record<string, string | number | boolean | null>>(sql`
      WITH earned AS (
        SELECT coalesce(merchant_account_id, referred_seller_id) AS merchant_id, max(merchant_name) AS merchant_name,
          coalesce(sum(amount) FILTER (WHERE status = 'earned'), 0) AS commission,
          coalesce(sum(amount) FILTER (WHERE status = 'reversed'), 0) AS reversed,
          max(created_at) AS last_at
        FROM referral_commissions
        WHERE referrer_seller_id = ${partnerId} AND coalesce(merchant_account_id, referred_seller_id) IS NOT NULL
        GROUP BY 1
      ), alive AS (${merchantsWithPhones(sql`r.referred_by_seller_id = ${partnerId}`)}),
      others AS (${otherTermsMerchants(sql`r.referred_by_seller_id = ${partnerId}`)})
      SELECT
        coalesce(m.id, e.merchant_id) AS merchant_account_id,
        coalesce(nullif(m.display_name, ''), m.business_name, e.merchant_name, '') AS name,
        m.support_phone AS phone,
        coalesce(m.referred_at, m.created_at)::text AS signed_up_at,
        m.referral_excluded_at::text AS excluded_at,
        (SELECT count(*)::int FROM stores st WHERE st.seller_id = m.id AND st.deleted_at IS NULL) AS stores,
        CASE WHEN m.id IS NOT NULL THEN coalesce((SELECT sum(t.amount) FROM seller_wallet_top_ups t WHERE t.seller_id = m.id AND t.status = 'succeeded'), 0)::text END AS topped_up,
        coalesce(e.commission, 0)::text AS commission,
        coalesce(e.reversed, 0)::text AS reversed,
        coalesce(m.same_phone, false) AS same_phone,
        m.id IS NULL AS deleted,
        t.percent, t.months, t.earning,
        (SELECT count(*)::int FROM others WHERE earning) AS others_earning
      FROM alive m
      FULL JOIN earned e ON e.merchant_id = m.id
      LEFT JOIN others t ON t.id = m.id
      ORDER BY coalesce(m.referred_at, m.created_at, e.last_at) DESC
      LIMIT 500
    `),
    q
      .select()
      .from(referralCommissions)
      .where(eq(referralCommissions.referrerSellerId, partnerId))
      .orderBy(desc(referralCommissions.createdAt))
      .limit(ADMIN_COMMISSIONS_SHOWN),
    getPartnerTerms(partnerId, q),
    q
      .select({
        id: partnerTerms.id,
        percent: partnerTerms.percent,
        months: partnerTerms.months,
        appliesTo: partnerTerms.appliesTo,
        effectiveFrom: partnerTerms.effectiveFrom,
        adminName: sql<string | null>`coalesce(nullif(btrim(${users.fullName}), ''), ${users.email})`,
        note: partnerTerms.note,
      })
      .from(partnerTerms)
      .leftJoin(users, eq(users.id, partnerTerms.adminId))
      .where(eq(partnerTerms.partnerId, partnerId))
      .orderBy(desc(partnerTerms.effectiveFrom)),
  ]);
  return {
    partnerId,
    name: partner.name,
    phone: partner.phone,
    code: partner.code,
    status: partner.status as PartnerStatus,
    statusReason: partner.statusReason,
    joinedAt: partner.joinedAt,
    hasStore: partner.sellerId !== null,
    hasLogin: partner.loginId !== null,
    identity: identity.state,
    sameId: partner.sameId,
    balance: {
      earned: fromPiastres(balance.earned),
      paid: fromPiastres(balance.paid),
      requested: fromPiastres(balance.requested),
      forfeited: fromPiastres(balance.forfeited),
      available: fromPiastres(balance.available),
    },
    counts,
    terms,
    termsHistory: termsHistory.map((row) => ({ ...row, appliesTo: row.appliesTo as TermsAppliesTo })),
    othersEarning: Number(merchants[0]?.others_earning ?? 0),
    merchants: merchants.map((r) => ({
      merchantAccountId: String(r.merchant_account_id),
      name: String(r.name),
      phone: r.phone as string | null,
      signedUpAt: r.signed_up_at as string | null,
      stores: Number(r.stores),
      toppedUp: r.topped_up === null ? null : egp(r.topped_up),
      commission: egp(r.commission),
      reversed: egp(r.reversed),
      excludedAt: r.excluded_at as string | null,
      samePhone: Boolean(r.same_phone),
      deleted: Boolean(r.deleted),
      otherTerms: r.percent === null ? null : { percent: Number(r.percent), months: Number(r.months), earning: Boolean(r.earning) },
    })),
    commissions: commissions.map((row) => ({
      id: row.id,
      merchantName: row.merchantName,
      amount: row.amount,
      topUpAmount: row.topUpAmount,
      kind: row.kind,
      status: row.status,
      reversalReason: row.reversalReason,
      createdAt: row.createdAt,
    })),
  };
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

/** An audit row about a partner, never about their seller account. */
function auditPartner(
  tx: Tx,
  entry: Pick<Parameters<typeof writeAdminAudit>[1], "actorId" | "action" | "before" | "after" | "reason"> & { partnerId: string },
) {
  const { partnerId, ...rest } = entry;
  return writeAdminAudit(tx, { ...rest, sellerId: null, targetType: "partner", targetId: partnerId });
}

/**
 * Whom a decision is about, by the id in their row and never as the browser sent
 * it. Nobody decides on their own account; cancelling a commission is no such
 * decision, since it only takes money away.
 */
async function decidablePartner(tx: Tx, actorId: string, id: string): Promise<string> {
  const [row] = await tx.select({ id: partners.id }).from(partners).where(eq(partners.id, id));
  if (!row) throw new ReferralAdminFailure("not_found");
  if (row.id === actorId) throw new ReferralAdminFailure("own_account");
  return row.id;
}

// Withdrawals

type PayoutDecision = { status: "paid"; reference: string } | { status: "rejected"; reason: string };

function decidePayout(actorId: string, payoutId: string, decision: PayoutDecision, q: Queryable) {
  const paid = decision.status === "paid";
  // What the partner is told, and what the log keeps.
  const note = paid ? { reference: decision.reference } : { reason: decision.reason };
  return run(() =>
    q.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      const [request] = await tx
        .select({ partnerId: referralPayouts.referrerSellerId })
        .from(referralPayouts)
        .where(eq(referralPayouts.id, payoutId));
      if (!request) throw new ReferralAdminFailure("not_found");
      const partnerId = await decidablePartner(tx, actorId, request.partnerId);
      // Before the payout: a second admin, or a close at the same moment, waits here and then sees this decision.
      const { status, sellerStatus } = await lockPartner(tx, partnerId, "update");
      const closed = status === "closed";
      const [payout] = await tx
        .update(referralPayouts)
        .set({
          status: decision.status,
          ...(paid ? { reference: decision.reference } : { rejectionReason: decision.reason }),
          // A closed account keeps no payment details once nothing is left to send.
          ...(closed && { destination: {} }),
          reviewedBy: actorId,
          // Not now(): see wasGivenUp, which orders this against closing and reopening.
          reviewedAt: sql`clock_timestamp()`,
        })
        .where(and(eq(referralPayouts.id, payoutId), eq(referralPayouts.status, "requested")))
        .returning({ amount: referralPayouts.amount });
      if (!payout) throw new ReferralAdminFailure("already_reviewed");
      const { amount } = payout;

      if (closed && !paid) {
        // The amount is back in the balance, and a closed account gives its balance up. A commission cancelled
        // while the request waited is not in the balance any more, so it isn't given up either.
        const { available } = await getPartnerBalance(tx, partnerId);
        const givenUp = Math.min(toPiastres(amount), Math.max(available, 0));
        await tx
          .update(partners)
          .set({ forfeited: sql`${partners.forfeited} + ${fromPiastres(givenUp)}::numeric`, updatedAt: sql`now()` })
          .where(eq(partners.id, partnerId));
      }

      await auditPartner(tx, {
        actorId,
        partnerId,
        action: `referral_payout_${decision.status}`,
        before: { status: "requested", amount },
        after: { status: decision.status, payoutId, ...(paid && note) },
        reason: paid ? `Paid, reference ${decision.reference}` : decision.reason,
      });
      await ringPartner(tx, {
        partnerId,
        type: `payout_${decision.status}`,
        data: { amount, payoutId, ...note },
        dedupeKey: `payout_${decision.status}:${payoutId}`,
      });
      // The seller bell needs a seller row, and opens a page a closed partner can't use.
      if (sellerStatus !== null && !closed) {
        await notifyPayoutDecision(tx, { sellerId: partnerId, payoutId, decision: decision.status, amount, reason: paid ? null : decision.reason });
      }
      return { payoutId };
    }),
  );
}

const markPaidSchema = z.object({ payoutId: z.uuid(), reference: z.string().trim().min(2).max(120) });

/** The admin sent the money: records the transfer reference. */
export async function markReferralPayoutPaid(actorId: string, input: unknown, q: Queryable = db) {
  const parsed = markPaidSchema.safeParse(input);
  if (!parsed.success) return { success: false as const, error: "invalid_input" as const };
  return decidePayout(actorId, parsed.data.payoutId, { status: "paid", reference: parsed.data.reference }, q);
}

const rejectSchema = z.object({ payoutId: z.uuid(), reason });

/** Declines a request; its amount returns to the partner's balance, or is given up when the account is closed. */
export async function rejectReferralPayout(actorId: string, input: unknown, q: Queryable = db) {
  const parsed = rejectSchema.safeParse(input);
  if (!parsed.success) return { success: false as const, error: "invalid_input" as const };
  return decidePayout(actorId, parsed.data.payoutId, { status: "rejected", reason: parsed.data.reason }, q);
}

// ID checks

const decideIdentitySchema = z.object({ partnerId: z.uuid(), submittedAt: z.string().min(1).max(40) });
const rejectIdentitySchema = decideIdentitySchema.extend({ reason });

/** Decides on exactly the ID the admin saw: one already decided, or sent again since, changes nothing. */
function decideIdentity(
  actorId: string,
  input: z.output<typeof decideIdentitySchema>,
  decision: { status: "verified" } | { status: "rejected"; reason: string },
  q: Queryable,
) {
  const { submittedAt } = input;
  const rejection = decision.status === "rejected" ? decision.reason : null;
  return run(() =>
    q.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      const partnerId = await decidablePartner(tx, actorId, input.partnerId);
      // Before the ID row, as submitIdentity and a close do.
      await lockPartner(tx, partnerId, "update");
      const [row] = await tx
        .update(partnerIdentities)
        .set({ status: decision.status, rejectionReason: rejection, reviewedBy: actorId, reviewedAt: sql`now()` })
        .where(and(eq(partnerIdentities.partnerId, partnerId), eq(partnerIdentities.status, "submitted"), sql`${submission} = ${submittedAt}`))
        .returning({ idType: partnerIdentities.idType });
      if (!row) throw new ReferralAdminFailure("changed");
      // Never the name or the number: the log outlives them.
      await auditPartner(tx, {
        actorId,
        partnerId,
        action: `partner_identity_${decision.status}`,
        before: { status: "submitted" },
        after: { status: decision.status, idType: row.idType, submittedAt },
        reason: rejection ?? "ID checked",
      });
      await ringPartner(tx, {
        partnerId,
        type: `identity_${decision.status}`,
        data: rejection ? { reason: rejection } : {},
        // A refused partner can send another one, which gets its own bell.
        dedupeKey: `identity_${decision.status}:${submittedAt}`,
      });
      return { partnerId };
    }),
  );
}

/** The ID is right: the partner can withdraw. */
export async function verifyPartnerIdentity(actorId: string, input: unknown, q: Queryable = db) {
  const parsed = decideIdentitySchema.safeParse(input);
  if (!parsed.success) return { success: false as const, error: "invalid_input" as const };
  return decideIdentity(actorId, parsed.data, { status: "verified" }, q);
}

/** The partner reads the reason and can send another ID. */
export async function rejectPartnerIdentity(actorId: string, input: unknown, q: Queryable = db) {
  const parsed = rejectIdentitySchema.safeParse(input);
  if (!parsed.success) return { success: false as const, error: "invalid_input" as const };
  return decideIdentity(actorId, parsed.data, { status: "rejected", reason: parsed.data.reason }, q);
}

// Suspend and reopen

/** Merchants that would earn for a partner again and also count for an employee, who was credited for them or has them: one merchant would reward two. The admin approves that first (rulings L-37, L-41). */
export type BothRewarded = {
  /** How many. */
  rewardsBoth: number;
  /** Names exactly these merchants, each with its employee. The approval sends it back. Null: none. */
  rewardKey: string | null;
};

type Shared = BothRewarded & { merchantIds: string[] };

/** The merchants of a partner who don't earn now and would by `earnsAgain`, a condition on a merchant `r` and the `terms` they have. */
async function sharedMerchants(tx: Tx, partnerId: string, earnsAgain: SQL): Promise<Shared> {
  const rows = await tx.execute<{ id: string; owner: string | null }>(sql`
    SELECT r.id, a.owner_member_id AS owner
      FROM sellers r
      CROSS JOIN LATERAL ${merchantTermsSql("r", NOW)} terms
      LEFT JOIN merchant_acquisitions a ON a.merchant_account_id = r.id
     WHERE r.referred_by_seller_id = ${partnerId} AND r.referral_excluded_at IS NULL AND ${earnsAgain}
       AND (a.owner_member_id IS NOT NULL OR EXISTS (SELECT 1 FROM sales_credits c WHERE c.merchant_account_id = r.id AND c.state <> 'rejected'))
     ORDER BY r.id`);
  return {
    rewardsBoth: rows.length,
    rewardKey: rows.length ? revisionOf(rows.map(({ id, owner }) => `${id}:${owner ?? ""}`)) : null,
    merchantIds: rows.map(({ id }) => id),
  };
}

/** What a partner earns again from the moment a closed account opens, a top-up that waits included. Their terms stay, so nothing else changes. */
const sharedOnReopening = (tx: Tx, partnerId: string) => sharedMerchants(tx, partnerId, sql`(${earnsFor(sql`terms.months`)} OR ${waitingTopUpEarns("r")})`);

/** Refuses unless the admin approved exactly these merchants, and saves that approval with each. Before the partner earns again, so no payment comes between. */
async function approveShared(tx: Tx, actorId: string, shared: Shared, approved: string | null, why: string): Promise<void> {
  if (approved !== shared.rewardKey) throw new ReferralAdminFailure("reward_both");
  if (!(await approveDoubleReward(tx, { actorId, merchantIds: shared.merchantIds, reason: why }))) throw new ReferralAdminFailure("own_team");
}

/** What opening this partner's closed account now would do. Nothing is saved. */
export async function previewPartnerReopening(actorId: string, input: unknown, q: Queryable = db) {
  const parsed = z.object({ partnerId: z.uuid() }).safeParse(input);
  if (!parsed.success) return { success: false as const, error: "invalid_input" as const };
  return run(() =>
    q.transaction(async (tx): Promise<BothRewarded> => {
      await assertAdminActor(tx, actorId);
      const partnerId = await decidablePartner(tx, actorId, parsed.data.partnerId);
      const [partner] = await tx.select({ status: partners.status }).from(partners).where(eq(partners.id, partnerId));
      if (!partner) throw new ReferralAdminFailure("not_found");
      if (partner.status !== "closed") return { rewardsBoth: 0, rewardKey: null };
      const { rewardsBoth, rewardKey } = await sharedOnReopening(tx, partnerId);
      return { rewardsBoth, rewardKey };
    }),
  );
}

const statusSchema = z.object({ partnerId: z.uuid(), status: z.enum(["active", "suspended"]), reason, rewardBoth: rewardBothSchema });

/**
 * Suspends an active partner, who reads the reason, still earns and can't
 * withdraw; or opens a suspended or closed account again. A closed one starts
 * over: they accept the terms and give their name again, and the balance they
 * gave up stays given up. When they would earn again from merchants that also
 * count for an employee, `rewardBoth` has to be the key the admin was shown.
 */
export async function setPartnerStatus(actorId: string, input: unknown, q: Queryable = db) {
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return { success: false as const, error: "invalid_input" as const };
  const { status, reason: why, rewardBoth } = parsed.data;
  return run(() =>
    q.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      const partnerId = await decidablePartner(tx, actorId, parsed.data.partnerId);
      // No employee is given one of their merchants meanwhile. Always before the partner's lock.
      if (status === "active") await lockTeam(tx);
      const { status: before } = await lockPartner(tx, partnerId, "update");
      if (!before) throw new ReferralAdminFailure("not_found");
      if (status === "suspended" ? before !== "active" : before === "active") throw new ReferralAdminFailure("already_reviewed");
      if (before === "closed") {
        const [login] = await tx.select({ id: users.id }).from(users).where(eq(users.id, partnerId));
        if (!login) throw new ReferralAdminFailure("no_login");
      }
      const reopened = before === "closed";
      // A suspended partner earned all along.
      const shared = reopened ? await sharedOnReopening(tx, partnerId) : null;
      if (shared) await approveShared(tx, actorId, shared, rewardBoth, why);
      const [row] = await tx
        .update(partners)
        .set({
          status,
          statusReason: status === "suspended" ? why : null,
          // The commission repair starts from here: what merchants paid while the account was closed never earns.
          // A suspended partner earned all along, so lifting that changes nothing.
          ...(reopened && { reopenedAt: sql`clock_timestamp()` }),
          updatedAt: sql`now()`,
        })
        .where(eq(partners.id, partnerId))
        .returning({ reopenedAt: partners.reopenedAt });
      await auditPartner(tx, {
        actorId,
        partnerId,
        action: status === "suspended" ? "partner_suspended" : "partner_reopened",
        before: { status: before },
        // wasGivenUp reads every reopening from here; the partner's row keeps the last one.
        after: { status, ...(reopened && { reopenedAt: row!.reopenedAt }), ...(shared?.rewardsBoth && { alsoRewardsEmployees: shared.rewardsBoth }) },
        reason: why,
      });
      return { partnerId };
    }),
  );
}

// Commission terms

/** How many merchants of a partner a change would touch, of those who earn before or after it. */
export type TermsPreview = BothRewarded & {
  /** Current merchants who get another percentage or time from now on. */
  touched: number;
  /** Earning now, and no more after the change. */
  stops: number;
  /** Their time had ended, and they earn again. */
  starts: number;
};

/** What these terms would do to the partner's current merchants from this moment on. */
async function effectOnMerchants(tx: Tx, partnerId: string, { percent, months, appliesTo }: PartnerTerms & { appliesTo: TermsAppliesTo }): Promise<Omit<TermsPreview, keyof BothRewarded> & { shared: Shared }> {
  // A current merchant signed up before this moment, so terms for new ones never reach them.
  if (appliesTo === "new") return { touched: 0, stops: 0, starts: 0, shared: { rewardsBoth: 0, rewardKey: null, merchantIds: [] } };
  const [counts] = await tx.execute<{ touched: number; stops: number; starts: number }>(sql`
    SELECT
      (count(*) FILTER (WHERE m.differs AND (m.earns OR m.would_earn)))::int AS touched,
      (count(*) FILTER (WHERE m.earns AND NOT m.would_earn))::int AS stops,
      (count(*) FILTER (WHERE m.would_earn AND NOT m.earns))::int AS starts
    FROM (
      SELECT r.id, (terms.percent, terms.months) <> (${percent}::int, ${months}::int) AS differs,
        ${earnsFor(sql`terms.months`)} AS earns, ${earnsFor(sql`${months}::int`)} AS would_earn
      FROM sellers r CROSS JOIN LATERAL ${merchantTermsSql("r", NOW)} terms
      WHERE r.referred_by_seller_id = ${partnerId} AND r.referral_excluded_at IS NULL
    ) m
  `);
  return { ...counts!, shared: await sharedMerchants(tx, partnerId, sql`${earnsFor(sql`${months}::int`)} AND NOT ${earnsFor(sql`terms.months`)}`) };
}

/** What saving these terms now would do to the current merchants. Nothing is saved. */
export async function previewPartnerTerms(actorId: string, input: unknown, q: Queryable = db) {
  const parsed = termsPreviewSchema.safeParse(input);
  if (!parsed.success) return { success: false as const, error: "invalid_terms" as const };
  return run(() =>
    q.transaction(async (tx): Promise<TermsPreview> => {
      await assertAdminActor(tx, actorId);
      const partnerId = await decidablePartner(tx, actorId, parsed.data.partnerId);
      const { shared: { rewardsBoth, rewardKey }, ...counts } = await effectOnMerchants(tx, partnerId, parsed.data);
      return { ...counts, rewardsBoth, rewardKey };
    }),
  );
}

/**
 * A partner's own percentage and months from this moment on. What was earned, and what a
 * payment started before it earns, stays. The partner is told the new terms, and never the
 * note or who set them. When they would earn again from merchants that also count for an
 * employee, `rewardBoth` has to be the key the admin was shown: another one means they saw others.
 */
export async function setPartnerTerms(actorId: string, input: unknown, q: Queryable = db) {
  const parsed = termsChangeSchema.safeParse(input);
  if (!parsed.success) return { success: false as const, error: "invalid_terms" as const };
  const { id, percent, months, appliesTo, note, rewardBoth } = parsed.data;
  return run(() =>
    q.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      const partnerId = await decidablePartner(tx, actorId, parsed.data.partnerId);
      // No employee is given one of these merchants meanwhile. Always before the partner's lock.
      if (appliesTo === "all") await lockTeam(tx);
      // A commission being written and a second admin wait for each other here.
      const { status } = await lockPartner(tx, partnerId, "update");

      const [saved] = await tx.select().from(partnerTerms).where(eq(partnerTerms.id, id));
      if (saved) {
        const same = saved.partnerId === partnerId && saved.percent === percent && saved.months === months && saved.appliesTo === appliesTo;
        if (!same) throw new ReferralAdminFailure("already_saved");
        return { partnerId };
      }
      if (status === "closed") throw new ReferralAdminFailure("closed");

      const [newest] = await newestTerms(partnerId, tx);
      const before: PartnerTerms = newest ? { percent: newest.percent, months: newest.months } : DEFAULT_PARTNER_TERMS;
      // The newest terms are everybody's when they were set for all, or never set.
      const forEverybody = !newest || newest.appliesTo === "all";
      if (before.percent === percent && before.months === months && (appliesTo === "new" || forEverybody)) throw new ReferralAdminFailure("no_change");
      const { shared } = await effectOnMerchants(tx, partnerId, parsed.data);
      await approveShared(tx, actorId, shared, rewardBoth, note);

      // Under the partner's lock, so changes and commissions have one order.
      await tx.insert(partnerTerms).values({ id, partnerId, percent, months, appliesTo, effectiveFrom: sql`clock_timestamp()`, adminId: actorId, note });
      await auditPartner(tx, {
        actorId,
        partnerId,
        action: "partner_terms_changed",
        before,
        after: { termsId: id, percent, months, appliesTo, ...(shared.rewardsBoth > 0 && { alsoRewardsEmployees: shared.rewardsBoth }) },
        reason: note,
      });
      await ringPartner(tx, { partnerId, type: "terms_changed", data: { percent, months, appliesTo }, dedupeKey: `terms_changed:${id}` });
      return { partnerId };
    }),
  );
}

// Cancelled commissions

/**
 * Whether the commission being cancelled was given up at a close, so that its
 * amount is part of `forfeited`. It was, at the first close after it was earned
 * where no withdrawal held it: one asked for in between that was paid, is still
 * open, or was refused only after the reopening. A request refused earlier gave
 * the amount back, and the close took it.
 *
 * `partners` keeps the last close only, so the closes come from the reopenings
 * in admin_audit_log, which is append-only; nothing is earned or asked for while
 * an account is closed. All these times are taken under the partner's lock.
 */
const wasGivenUp = (partnerId: string, closedNow: boolean) => sql<boolean>`EXISTS (
  SELECT 1 FROM (
    SELECT (l.after->>'reopenedAt')::timestamptz AS reopened_at FROM admin_audit_log l
    WHERE l.target_type = 'partner' AND l.target_id = ${partnerId} AND l.action = 'partner_reopened'
    UNION ALL
    SELECT 'infinity'::timestamptz WHERE ${closedNow}::boolean
  ) closing
  WHERE closing.reopened_at > referral_commissions.created_at
    AND NOT EXISTS (
      SELECT 1 FROM referral_payouts o
      WHERE o.referrer_seller_id = ${partnerId}
        AND o.created_at >= referral_commissions.created_at AND o.created_at < closing.reopened_at
        AND (o.status IN ('paid', 'requested') OR o.reviewed_at > closing.reopened_at)
    )
)`;

/**
 * Cancels the earned commissions of one partner that match `which`, and returns
 * their sum in piastres. What was given up at a close comes off `forfeited`: a
 * reopened partner would pay for it twice.
 */
async function cancelCommissions(tx: Tx, input: { actorId: string; partnerId: string; reason: string; which: SQL }) {
  const { actorId, partnerId } = input;
  const { status } = await lockPartner(tx, partnerId, "update");
  const cancelled = await tx
    .update(referralCommissions)
    .set({ status: "reversed", reversedAt: sql`now()`, reversedBy: actorId, reversalReason: input.reason })
    .where(and(eq(referralCommissions.referrerSellerId, partnerId), eq(referralCommissions.status, "earned"), input.which))
    .returning({ amount: referralCommissions.amount, givenUp: wasGivenUp(partnerId, status === "closed") });
  const sum = (rows: typeof cancelled) => rows.reduce((total, row) => total + toPiastres(row.amount), 0);
  const givenUp = sum(cancelled.filter((row) => row.givenUp));
  if (givenUp > 0) {
    await tx
      .update(partners)
      .set({ forfeited: sql`greatest(${partners.forfeited} - ${fromPiastres(givenUp)}::numeric, 0)`, updatedAt: sql`now()` })
      .where(eq(partners.id, partnerId));
  }
  return { count: cancelled.length, total: fromPiastres(sum(cancelled)) };
}

const reverseSchema = z.object({ merchantAccountId: z.uuid(), reason });

/**
 * A merchant is fake: cancels all the commissions they brought and, while their
 * account exists, marks it excluded, so it stops counting for the partner and
 * earns them nothing more. A deleted account is found by its commissions.
 */
export async function reverseReferralCommissions(actorId: string, input: unknown, q: Queryable = db) {
  const parsed = reverseSchema.safeParse(input);
  if (!parsed.success) return { success: false as const, error: "invalid_input" as const };
  const { merchantAccountId, reason: why } = parsed.data;
  return run(() =>
    q.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      // The merchant before the partner, as a payment of theirs does.
      const [merchant] = await tx
        .select({ partnerId: sellers.referredBySellerId, excludedAt: sellers.referralExcludedAt })
        .from(sellers)
        .where(eq(sellers.id, merchantAccountId))
        .for("update");
      const theirs = or(eq(referralCommissions.merchantAccountId, merchantAccountId), eq(referralCommissions.referredSellerId, merchantAccountId))!;
      let partnerId = merchant?.partnerId;
      if (!merchant) {
        const [row] = await tx.select({ partnerId: referralCommissions.referrerSellerId }).from(referralCommissions).where(theirs).limit(1);
        partnerId = row?.partnerId;
      }
      if (!partnerId) throw new ReferralAdminFailure("not_found");

      const cancelled = await cancelCommissions(tx, { actorId, partnerId, reason: why, which: theirs });
      if (!cancelled.count && (!merchant || merchant.excludedAt)) throw new ReferralAdminFailure("already_reviewed");
      if (merchant) await tx.update(sellers).set({ referralExcludedAt: sql`now()` }).where(eq(sellers.id, merchantAccountId));
      await auditPartner(tx, {
        actorId,
        partnerId,
        action: "referral_commissions_reversed",
        before: { merchantAccountId, excluded: Boolean(merchant?.excludedAt) },
        after: { merchantAccountId, excluded: Boolean(merchant), reversedCount: cancelled.count, reversedAmount: cancelled.total },
        reason: why,
      });
      return { reversedCount: cancelled.count, reversedAmount: cancelled.total };
    }),
  );
}

const reverseOneSchema = z.object({ commissionId: z.uuid(), reason });

/** Cancels one commission. The merchant's other ones stay, and later payments still earn. */
export async function reverseReferralCommission(actorId: string, input: unknown, q: Queryable = db) {
  const parsed = reverseOneSchema.safeParse(input);
  if (!parsed.success) return { success: false as const, error: "invalid_input" as const };
  const { commissionId, reason: why } = parsed.data;
  return run(() =>
    q.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      const [row] = await tx
        .select({ partnerId: referralCommissions.referrerSellerId, merchantAccountId: referralCommissions.merchantAccountId })
        .from(referralCommissions)
        .where(eq(referralCommissions.id, commissionId));
      if (!row) throw new ReferralAdminFailure("not_found");
      const cancelled = await cancelCommissions(tx, { actorId, partnerId: row.partnerId, reason: why, which: eq(referralCommissions.id, commissionId) });
      if (!cancelled.count) throw new ReferralAdminFailure("already_reviewed");
      await auditPartner(tx, {
        actorId,
        partnerId: row.partnerId,
        action: "referral_commission_reversed",
        before: { commissionId, status: "earned" },
        after: { commissionId, status: "reversed", merchantAccountId: row.merchantAccountId, reversedAmount: cancelled.total },
        reason: why,
      });
      return { reversedAmount: cancelled.total };
    }),
  );
}

const relockSchema = z.object({ sellerId: z.uuid(), reason });

/** Clears a referrer's unlock; it comes back only when the (honest) counts reach 10 again. */
export async function relockReferrer(actorId: string, input: unknown, q: Queryable = db) {
  const parsed = relockSchema.safeParse(input);
  if (!parsed.success) return { success: false as const, error: "invalid_input" as const };
  return run(() =>
    q.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      const [row] = await tx
        .update(sellers)
        .set({ referralUnlockedAt: null })
        .where(and(eq(sellers.id, parsed.data.sellerId), sql`${sellers.referralUnlockedAt} IS NOT NULL`))
        .returning({ id: sellers.id });
      if (!row) throw new ReferralAdminFailure("already_reviewed");
      await auditPartner(tx, {
        actorId,
        partnerId: parsed.data.sellerId,
        action: "referral_relocked",
        before: { unlocked: true },
        after: { unlocked: false },
        reason: parsed.data.reason,
      });
      return { sellerId: row.id };
    }),
  );
}
