/**
 * What a partner sees of their merchants and money (ROADMAP.md F-202a). Server-only, never cached.
 *
 * The partner id comes from the session and every query filters by it. A merchant's
 * email, orders, sales and customers are never selected here, and their phone only while
 * they allow it (`partner_contact_consent_at`).
 */
import { and, count, db, desc, eq, partners, referralCommissions, referralPayouts, sellers, sql } from "@workspace/db";
import { z } from "zod";

import { effectivePlanId } from "../billing/billing.lib";
import { trialEndSql } from "../billing/order-lock.server";
import type { IdentityState } from "../identity/identity.lib";
import { getIdentityChecks } from "../identity/identity.server";
import { cairoToday } from "../products/preorder.lib";
import { fromPiastres, maskDestination, payoutRequestSchema, toPiastres, type PayoutMethod } from "../referrals/referrals.lib";
import { merchantNameSql, toppedUpEgpSql } from "../referrals/referrals.server";
import { isSwitchOn } from "../stores/platform-switches.server";
import { closingAmounts, getPartnerBalance, savedAccountKey, type ClosingAmounts } from "./money.server";
import { earningDaysLeft, merchantStage, needsFollowUp, partnerWithdrawBlock, type MerchantStage, type PartnerStatus, type PartnerWithdrawBlock } from "./partners.lib";
import { merchantTermsSql } from "./terms.server";

export const PARTNER_PAGE_SIZE = 25;
const FOLLOW_UP_SHOWN = 5;
const MONTHS_SHOWN = 12;

/** Amounts are EGP ("1199.00"), moments are ISO. `name` is "" when the store has none. */
export type PartnerMerchant = {
  id: string;
  name: string;
  stage: MerchantStage;
  /** An admin marked the account fake: it is listed and counts in no number. */
  notCounted: boolean;
  plan: string;
  published: boolean;
  signedUpAt: string;
  trialEndsAt: string;
  totalPaid: string;
  commission: string;
  /** What their payments earn now, by their own terms: it can differ from the partner's for new merchants. */
  percent: number;
  earningDaysLeft: number;
  /** The source name of the link that brought them. */
  source: string | null;
  /** Null unless the merchant allows it. */
  phone: string | null;
};

/** `merchantName` is "" when it was never saved and the account is gone. */
export type PartnerCommission = {
  id: string;
  createdAt: string;
  merchantName: string;
  paid: string;
  amount: string;
  kind: "percent" | "signup_bonus";
  status: "earned" | "reversed";
  reason: string | null;
};

/** The merchant a commission is about, also after the account is deleted (`referred_seller_id` is NULL then). */
const MERCHANT_ID = sql.raw("coalesce(c.merchant_account_id, c.referred_seller_id)");
const cairoDay = (at: ReturnType<typeof sql>, format: "YYYY-MM-DD" | "YYYY-MM") =>
  sql`to_char(${at} AT TIME ZONE 'Africa/Cairo', ${sql.raw(`'${format}'`)})`;

type LoadedMerchant = PartnerMerchant & { hasPaid: boolean; signedUpDay: string; followUp: boolean };

/** Every merchant of the partner, newest sign-up first. The stage comes from `merchantStage`, so all of them are read. */
async function loadMerchants(partnerId: string, now: Date): Promise<LoadedMerchant[]> {
  const rows = await db.execute<{
    id: string;
    name: string | null;
    plan: string | null;
    plan_expires_at: string | null;
    plan_grace_until: string | null;
    not_counted: boolean;
    published: boolean;
    signed_up_at: string;
    signed_up_day: string;
    trial_ends_at: string;
    last_paid_at: string | null;
    total_paid: string;
    commission: string;
    percent: number;
    months: number;
    source: string | null;
    phone: string | null;
  }>(sql`
    WITH mine AS (
      SELECT ${MERCHANT_ID} AS merchant_id, sum(c.amount) AS commission
      FROM referral_commissions c
      WHERE c.referrer_seller_id = ${partnerId} AND c.status = 'earned'
      GROUP BY 1
    )
    SELECT
      r.id,
      btrim(${merchantNameSql("r")}) AS name,
      r.plan, r.plan_expires_at::text, r.plan_grace_until::text,
      r.referral_excluded_at IS NOT NULL AS not_counted,
      EXISTS (SELECT 1 FROM stores p WHERE p.seller_id = r.id AND p.deleted_at IS NULL AND p.site_status = 'published') AS published,
      coalesce(r.referred_at, r.created_at)::text AS signed_up_at,
      ${cairoDay(sql`coalesce(r.referred_at, r.created_at)`, "YYYY-MM-DD")} AS signed_up_day,
      ${trialEndSql(sql`r.created_at`)}::text AS trial_ends_at,
      (SELECT max(t.created_at) FROM seller_wallet_top_ups t WHERE t.seller_id = r.id AND t.status = 'succeeded')::text AS last_paid_at,
      ${toppedUpEgpSql("r")}::text AS total_paid,
      coalesce(mine.commission, 0)::numeric(12,2)::text AS commission,
      terms.percent, terms.months,
      r.referral_source AS source,
      CASE WHEN r.partner_contact_consent_at IS NOT NULL THEN nullif(btrim(r.support_phone), '') END AS phone
    FROM sellers r
    LEFT JOIN mine ON mine.merchant_id = r.id
    CROSS JOIN LATERAL ${merchantTermsSql("r", sql`now()`)} terms
    WHERE r.referred_by_seller_id = ${partnerId}
    ORDER BY coalesce(r.referred_at, r.created_at) DESC, r.id
  `);
  return rows.map((row) => {
    const signedUpAt = new Date(row.signed_up_at);
    const trialEndsAt = new Date(row.trial_ends_at);
    const stage = merchantStage({
      now,
      trialEndsAt,
      lastPaidAt: row.last_paid_at ? new Date(row.last_paid_at) : null,
      plan: row.plan ?? "free",
      planExpiresAt: row.plan_expires_at ? new Date(row.plan_expires_at) : null,
    });
    const daysLeft = earningDaysLeft(signedUpAt, now, row.months);
    return {
      id: row.id,
      name: row.name ?? "",
      stage,
      notCounted: row.not_counted,
      plan: effectivePlanId({ plan: row.plan, planExpiresAt: row.plan_expires_at, planGraceUntil: row.plan_grace_until }, now),
      published: row.published,
      signedUpAt: signedUpAt.toISOString(),
      trialEndsAt: trialEndsAt.toISOString(),
      totalPaid: row.total_paid,
      commission: row.commission,
      percent: row.percent,
      earningDaysLeft: daysLeft,
      source: row.source,
      phone: row.phone,
      hasPaid: row.last_paid_at !== null,
      signedUpDay: row.signed_up_day,
      followUp: !row.not_counted && needsFollowUp({ stage, trialEndsAt, earningDaysLeft: daysLeft, now }),
    };
  });
}

type PartnerFollowUp = Omit<PartnerMerchant, "id" | "percent" | "source" | "phone">;

/** Only the fields a partner may see: what is worked out on the way stays here. */
const toFollowUp = (m: LoadedMerchant): PartnerFollowUp => ({
  name: m.name,
  stage: m.stage,
  notCounted: m.notCounted,
  plan: m.plan,
  published: m.published,
  signedUpAt: m.signedUpAt,
  trialEndsAt: m.trialEndsAt,
  totalPaid: m.totalPaid,
  commission: m.commission,
  earningDaysLeft: m.earningDaysLeft,
});
/** With what only the list shows; it needs the id to open the merchant's commissions. */
const toPartnerMerchant = (m: LoadedMerchant): PartnerMerchant => ({ id: m.id, ...toFollowUp(m), percent: m.percent, source: m.source, phone: m.phone });

/** The `length` Cairo days up to `today` (YYYY-MM-DD), oldest first. */
function lastDays(today: string, length: number): string[] {
  const [y, m, d] = today.split("-").map(Number) as [number, number, number];
  return Array.from({ length }, (_, i) => new Date(Date.UTC(y, m - 1, d - (length - 1 - i))).toISOString().slice(0, 10));
}

/** The `length` months up to the one of `today` (YYYY-MM), oldest first. */
function lastMonths(today: string, length: number): string[] {
  const [y, m] = today.split("-").map(Number) as [number, number];
  return Array.from({ length }, (_, i) => new Date(Date.UTC(y, m - 1 - (length - 1 - i), 1)).toISOString().slice(0, 7));
}

export type PartnerOverview = {
  /** No merchant and no commission yet: the page shows how to start. */
  isNew: boolean;
  signUps: number;
  converted: number;
  activeMerchants: number;
  earnedAllTime: string;
  earnedThisMonth: string;
  available: string;
  /** Given up when the account was closed, before it was reopened: earned, and never in `available`. */
  forfeited: string;
  months: { month: string; earned: string }[];
  days: { day: string; signUps: number; firstPayments: number }[];
  /** The newest sign-ups to get in touch with. */
  followUp: PartnerFollowUp[];
};

/** `signUps`, `converted` and `days` are of the last `days` Cairo days, today included; the rest is of all time. */
export async function getPartnerOverview(partnerId: string, days: 7 | 30): Promise<PartnerOverview> {
  const now = new Date();
  const today = cairoToday(now);
  const dayList = lastDays(today, days);
  const monthList = lastMonths(today, MONTHS_SHOWN);

  const [merchants, balance, monthRows, firstRows] = await Promise.all([
    loadMerchants(partnerId, now),
    getPartnerBalance(db, partnerId),
    db.execute<{ month: string; earned: string }>(sql`
      SELECT ${cairoDay(sql`c.created_at`, "YYYY-MM")} AS month, sum(c.amount)::text AS earned
      FROM referral_commissions c
      WHERE c.referrer_seller_id = ${partnerId} AND c.status = 'earned'
        AND c.created_at >= ${`${monthList[0]}-01`}::timestamp AT TIME ZONE 'Africa/Cairo'
      GROUP BY 1
    `),
    // A merchant's first payment is the first that earned a commission, as the bell says. A fake account has none;
    // once it is deleted, only its cancelled commissions tell.
    db.execute<{ day: string; counted: boolean }>(sql`
      SELECT ${cairoDay(sql`min(c.created_at)`, "YYYY-MM-DD")} AS day,
        CASE WHEN bool_or(m.id IS NOT NULL) THEN bool_and(m.referral_excluded_at IS NULL) ELSE bool_or(c.status = 'earned') END AS counted
      FROM referral_commissions c
      LEFT JOIN sellers m ON m.id = c.referred_seller_id
      WHERE c.referrer_seller_id = ${partnerId}
      GROUP BY coalesce(c.merchant_account_id, c.referred_seller_id, c.id)
    `),
  ]);

  const counted = merchants.filter((m) => !m.notCounted);
  const inRange = counted.filter((m) => m.signedUpDay >= dayList[0]!);
  const byDay = new Map(dayList.map((day) => [day, { day, signUps: 0, firstPayments: 0 }]));
  for (const m of inRange) {
    const day = byDay.get(m.signedUpDay);
    if (day) day.signUps++;
  }
  for (const row of firstRows) {
    const day = row.counted ? byDay.get(row.day) : undefined;
    if (day) day.firstPayments++;
  }
  const earnedIn = new Map(monthRows.map((row) => [row.month, toPiastres(row.earned)]));
  const months = monthList.map((month) => ({ month, earned: fromPiastres(earnedIn.get(month) ?? 0) }));

  return {
    isNew: merchants.length === 0 && firstRows.length === 0,
    signUps: inRange.length,
    converted: inRange.filter((m) => m.hasPaid).length,
    activeMerchants: counted.filter((m) => m.stage === "active").length,
    earnedAllTime: fromPiastres(balance.earned),
    earnedThisMonth: months.at(-1)!.earned,
    available: fromPiastres(balance.available),
    forfeited: fromPiastres(balance.forfeited),
    months,
    days: [...byDay.values()],
    followUp: counted.filter((m) => m.followUp).slice(0, FOLLOW_UP_SHOWN).map(toFollowUp),
  };
}

/** The rows of `page` (from 1); a page past the end is the last one. */
const pageOffset = (page: number, total: number) => {
  const last = Math.max(1, Math.ceil(total / PARTNER_PAGE_SIZE));
  return (Math.min(Math.max(1, Math.trunc(page) || 1), last) - 1) * PARTNER_PAGE_SIZE;
};

/** `counts` follow the search and leave fake accounts out; `total` is what the chosen stage lists, them included under "all"; `found` is all the search matches, whatever the stage. */
export async function listPartnerMerchants(
  partnerId: string,
  input: { stage?: MerchantStage; search?: string; page: number },
): Promise<{ rows: PartnerMerchant[]; counts: Record<MerchantStage | "all", number>; total: number; found: number }> {
  const needle = input.search?.trim().toLowerCase() ?? "";
  // Compared here and not with LIKE, so `%` and `_` are plain characters.
  const found = (await loadMerchants(partnerId, new Date())).filter((m) => m.name.toLowerCase().includes(needle));
  const counts: Record<MerchantStage | "all", number> = { all: 0, on_trial: 0, active: 0, quiet: 0, trial_ended: 0 };
  for (const m of found) {
    if (m.notCounted) continue;
    counts.all++;
    counts[m.stage]++;
  }
  const listed = input.stage ? found.filter((m) => m.stage === input.stage && !m.notCounted) : found;
  const from = pageOffset(input.page, listed.length);
  return { rows: listed.slice(from, from + PARTNER_PAGE_SIZE).map(toPartnerMerchant), counts, total: listed.length, found: found.length };
}

const monthSchema = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/);

/** A filter that isn't a real month or id finds nothing, and so does another partner's merchant. */
export async function listPartnerCommissions(
  partnerId: string,
  input: { month?: string; merchantId?: string; status?: "earned" | "reversed"; page: number },
): Promise<{ rows: PartnerCommission[]; total: number }> {
  const { month, merchantId, status } = input;
  if (month !== undefined && !monthSchema.safeParse(month).success) return { rows: [], total: 0 };
  if (merchantId !== undefined && !z.uuid().safeParse(merchantId).success) return { rows: [], total: 0 };

  const c = referralCommissions;
  const where = and(
    eq(c.referrerSellerId, partnerId),
    status && eq(c.status, status),
    merchantId ? sql`coalesce(${c.merchantAccountId}, ${c.referredSellerId}) = ${merchantId}` : undefined,
    month
      ? sql`${c.createdAt} >= ${`${month}-01`}::timestamp AT TIME ZONE 'Africa/Cairo'
          AND ${c.createdAt} < (${`${month}-01`}::timestamp + interval '1 month') AT TIME ZONE 'Africa/Cairo'`
      : undefined,
  );
  const [counted] = await db.select({ total: count() }).from(c).where(where);
  const total = counted!.total;
  if (!total) return { rows: [], total };

  const rows = await db
    .select({
      id: c.id,
      createdAt: c.createdAt,
      // Today's name while the account exists, else the one saved with the commission.
      merchantName: sql<string>`${sql`btrim(coalesce((SELECT ${merchantNameSql("s")} FROM sellers s WHERE s.id = ${c.referredSellerId}), ${c.merchantName}, ''))`}`,
      paid: c.topUpAmount,
      amount: c.amount,
      kind: c.kind,
      status: c.status,
      reason: c.reversalReason,
    })
    .from(c)
    .where(where)
    .orderBy(desc(c.createdAt), desc(c.id))
    .limit(PARTNER_PAGE_SIZE)
    .offset(pageOffset(input.page, total));
  return {
    rows: rows.map((row) => ({
      ...row,
      createdAt: new Date(row.createdAt).toISOString(),
      kind: row.kind as PartnerCommission["kind"],
      status: row.status as PartnerCommission["status"],
    })),
    total,
  };
}

/** What the commission filters offer: the months and merchants the partner has commissions of, newest first. */
export async function listCommissionChoices(partnerId: string): Promise<{ months: string[]; merchants: { id: string; name: string }[]; cancelled: boolean }> {
  const [months, merchants] = await Promise.all([
    db.execute<{ month: string; cancelled: boolean }>(sql`
      SELECT ${cairoDay(sql`c.created_at`, "YYYY-MM")} AS month, bool_or(c.status = 'reversed') AS cancelled
      FROM referral_commissions c WHERE c.referrer_seller_id = ${partnerId} GROUP BY 1 ORDER BY 1 DESC
    `),
    db.execute<{ id: string; name: string }>(sql`
      SELECT mine.id, btrim(coalesce((SELECT ${merchantNameSql("s")} FROM sellers s WHERE s.id = mine.id), mine.saved_name, '')) AS name
      FROM (
        SELECT ${MERCHANT_ID} AS id, max(c.created_at) AS last_at,
          (array_agg(c.merchant_name ORDER BY c.created_at DESC) FILTER (WHERE c.merchant_name IS NOT NULL))[1] AS saved_name
        FROM referral_commissions c
        WHERE c.referrer_seller_id = ${partnerId} AND ${MERCHANT_ID} IS NOT NULL
        GROUP BY 1
      ) mine
      ORDER BY mine.last_at DESC
    `),
  ]);
  return { months: months.map(({ month }) => month), merchants: merchants.map(({ id, name }) => ({ id, name })), cancelled: months.some(({ cancelled }) => cancelled) };
}

// ---------------------------------------------------------------------------
// Payouts and closing
// ---------------------------------------------------------------------------

/** One withdrawal request. `destination` is masked, and "" once an account closed and its details are gone. */
export type PartnerPayout = {
  id: string;
  amount: string;
  method: PayoutMethod;
  destination: string;
  status: "requested" | "paid" | "rejected";
  reference: string | null;
  reason: string | null;
  createdAt: string;
};

export type SavedAccount = { method: PayoutMethod; holderName: string; bankName: string | null; masked: string };

/** Piastres. `block` is why a withdrawal isn't possible now; a name that doesn't match shows only once it is asked for. */
export type PartnerPayouts = {
  available: number;
  requested: number;
  forfeited: number;
  block: PartnerWithdrawBlock | null;
  identity: IdentityState;
  /** False for a partner who was paid before, and while the check is off. */
  identityNeeded: boolean;
  saved: SavedAccount | null;
  /** Names the exact saved account, for `getSavedDestination`. Null when there is none, or no secret to make it with. */
  savedKey: string | null;
  history: PartnerPayout[];
};

function savedAccount(destination: unknown): SavedAccount | null {
  const { data } = payoutRequestSchema.safeParse(destination);
  return data ? { method: data.method, holderName: data.holderName, bankName: data.method === "bank" ? data.bankName : null, masked: maskDestination(data) } : null;
}

export async function getSavedAccount(partnerId: string): Promise<SavedAccount | null> {
  const [row] = await db.select({ destination: partners.payoutDestination }).from(partners).where(eq(partners.id, partnerId)).limit(1);
  return savedAccount(row?.destination);
}

export async function getPartnerPayouts(partnerId: string, secret: string): Promise<PartnerPayouts> {
  const [balance, identity, checkOn, [row], payouts] = await Promise.all([
    getPartnerBalance(db, partnerId),
    getIdentityChecks(db, partnerId, "personal"),
    isSwitchOn("partners_open"),
    db
      .select({ status: partners.status, destination: partners.payoutDestination, sellerId: sellers.id, sellerStatus: sellers.status })
      .from(partners)
      .leftJoin(sellers, eq(sellers.id, partners.id))
      .where(eq(partners.id, partnerId))
      .limit(1),
    db.select().from(referralPayouts).where(eq(referralPayouts.referrerSellerId, partnerId)).orderBy(desc(referralPayouts.createdAt), desc(referralPayouts.id)),
  ]);
  const paidBefore = balance.paid > 0;
  const { data: destination } = payoutRequestSchema.safeParse(row?.destination);
  return {
    available: balance.available,
    requested: balance.requested,
    forfeited: balance.forfeited,
    // The same rules and values as `requestPartnerPayout`.
    block: partnerWithdrawBlock({
      partnerStatus: (row?.status as PartnerStatus | undefined) ?? "closed",
      sellerStatus: row?.sellerId ? (row.sellerStatus ?? "pending") : null,
      available: balance.available,
      hasOpenRequest: balance.requested > 0,
      paidBefore,
      identityRequired: checkOn,
      identity,
      holderName: null,
    }),
    identity,
    identityNeeded: checkOn && !paidBefore,
    saved: savedAccount(destination),
    savedKey: destination ? savedAccountKey(secret, partnerId, destination) : null,
    history: payouts.map((payout) => ({
      id: payout.id,
      amount: payout.amount,
      method: payout.method as PayoutMethod,
      destination: savedAccount(payout.destination)?.masked ?? "",
      status: payout.status as PartnerPayout["status"],
      reference: payout.reference,
      reason: payout.rejectionReason,
      createdAt: new Date(payout.createdAt).toISOString(),
    })),
  };
}

export type PartnerClosing = ClosingAmounts & { hasStore: boolean };

export async function getClosing(partnerId: string): Promise<PartnerClosing> {
  const [balance, store] = await Promise.all([getPartnerBalance(db, partnerId), db.select({ id: sellers.id }).from(sellers).where(eq(sellers.id, partnerId)).limit(1)]);
  return { ...closingAmounts(balance), hasStore: store.length > 0 };
}
