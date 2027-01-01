/**
 * Affiliate program, server side (ROADMAP.md F-37, 0117; referrers are partners
 * since F-202a, 0242). Server-only.
 *
 * - `postReferralCommission` runs inside the transaction that marks a store
 *   top-up succeeded (Kashier webhook and admin-approved manual top-up). One that
 *   fails never stops the top-up: `repairMissingCommissions` (../partners) posts
 *   it later. A reward is never doubled: the percent commission is one row
 *   per top-up (unique `top_up_id`), the switched-off sign-up bonus one row per
 *   referred seller (0168 partial unique index).
 * - Seller-facing reads always take the seller id from the session
 *   (requireSeller), never from the client. Withdrawals: ../partners/money.server.
 * - Nothing here touches a wallet table.
 */
import { and, db, eq, partners, referralCommissions, referralPayouts, sellers, sellerNotifications, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import type { SQL } from "drizzle-orm";
import {
  REFERRAL_PROGRAM,
  REFERRAL_SIGNUP_BONUS_PIASTRES,
  commissionPiastres,
  fromPiastres,
  maskDestination,
  normalizeReferralCode,
  payoutRequestSchema,
  signupBonusCrossed,
  toPiastres,
  topUpsPiastres,
  withdrawBlockReason,
  type PayoutDestination,
  type ReferralProgram,
  type SignupReferral,
  type WithdrawBlockReason,
} from "./referrals.lib";
import { employeeOfCode } from "./clicks.server";
import { ringPartner } from "../partners/bell.server";
import { getPartnerBalance } from "../partners/money.server";
import { ensureSellerPartner, lockPartner } from "../partners/partners.server";
import { merchantTermsSql } from "../partners/terms.server";
import { cairoDate } from "../emails/seller-insights.lib";
import { cairoToday } from "../products/preorder.lib";
import { SALES_CODE_RE } from "../sales/code.lib";
import { isEmployedLogin } from "../sales/employment.server";
import { invitePartner, partnerInvites, savedOrigin, signupEmailHash, type Registration, type SignupMarks } from "../sales/invites/claims.server";
import type { SignupOrigin } from "../sales/origin.lib";
import { sideSave } from "../sales/side-save.server";
import { hashOf } from "../sales/token.server";
import { normalizeTallabyPayPhone } from "../tallaby-pay/payouts.lib";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

// ---------------------------------------------------------------------------
// Attribution
// ---------------------------------------------------------------------------

type SignupPerson = { userId: string; phone: string; email?: string | null };

/** Whether the partner's account was closed at that moment. Needs `partners` in the query. */
export const partnerClosedAt = (at: SQL) =>
  sql<boolean>`(coalesce(${partners.closedAt} <= ${at}, ${partners.status} = 'closed')
                 AND (${partners.status} = 'closed' OR coalesce(${partners.reopenedAt} > ${at}, false)))`;

/** The partner found by `which`, unless they can't bring this person: closed (at `at`, or now), or the person is themselves. */
async function allowedReferrer(q: Queryable, which: SQL, person: SignupPerson, at?: string) {
  const [referrer] = await q
    .select({
      id: partners.id,
      closed: at ? partnerClosedAt(sql`${at}::timestamptz`) : sql<boolean>`${partners.status} = 'closed'`,
      phone: partners.phone,
      joinedAt: partners.termsAcceptedAt,
      sellerId: sellers.id,
      storePhone: sellers.supportPhone,
      email: sql<string | null>`(SELECT lower(au.email) FROM auth.users au WHERE au.id = ${partners.id})`,
    })
    .from(partners)
    .leftJoin(sellers, eq(sellers.id, partners.id))
    .where(which)
    .limit(1);
  if (!referrer || referrer.closed || referrer.id === person.userId) return null;
  const phone = normalizeTallabyPayPhone(person.phone);
  // A seller who never joined didn't give `partners.phone`: it is an old copy of the store's.
  const ownPhones = referrer.sellerId && !referrer.joinedAt ? [referrer.storePhone] : [referrer.phone, referrer.storePhone];
  if (ownPhones.some((own) => own && normalizeTallabyPayPhone(own) === phone)) return null;
  const email = person.email?.trim().toLowerCase();
  if (email && email === referrer.email) return null;
  return referrer;
}

type Referrer = { id: string; email: string | null };

/**
 * The first who doesn't work here: an employee is paid through the team's plan instead
 * (F-202d). If this can't be read for one of them, that one keeps the merchant.
 */
async function firstNotEmployed<T extends Referrer>(q: Queryable, referrers: T[]): Promise<T | null> {
  if (!referrers.length) return null;
  const left = [...referrers];
  try {
    return await sideSave(q, (sp) => notEmployedOn(sp, left, cairoToday()));
  } catch (error) {
    const [unread] = left;
    logServerError("referrals", "could not check whether the partner works here", { partnerId: unread?.id }, error);
    return unread ?? null;
  }
}
/** Takes everybody who works here off the front of `left`, and answers who is first then. */
async function notEmployedOn<T extends Referrer>(q: Queryable, left: T[], day: string): Promise<T | null> {
  while (left[0] && (await isEmployedLogin(q, { userId: left[0].id, email: left[0].email }, day))) left.shift();
  return left[0] ?? null;
}

/** The partners whose invite could bring this merchant, the best first, with the same refusals as their code. */
async function invitingPartners(q: Queryable, { phone, ...registration }: Registration & { phone: string }): Promise<(Referrer & { inviteId: string })[]> {
  const found: (Referrer & { inviteId: string })[] = [];
  for (const invite of await partnerInvites(q, registration)) {
    const referrer = await allowedReferrer(q, eq(partners.id, invite.partnerId), { userId: registration.userId, phone }, registration.made?.at);
    if (referrer && hashOf(referrer.email ?? "") !== invite.emailHash) found.push({ id: referrer.id, email: referrer.email, inviteId: invite.id });
  }
  return found;
}

/**
 * The partner whose code or link brought a seller account being created, or null. Unknown
 * codes, a closed partner, and the partner's own login, phone or login email are
 * ignored (the account is still created, just without a referrer).
 */
export async function resolveReferrerForSignup(
  q: Queryable,
  input: SignupPerson & { referralCode: unknown },
): Promise<string | null> {
  const code = normalizeReferralCode(input.referralCode);
  if (!code) return null;
  const referrer = await allowedReferrer(q, eq(partners.referralCode, code), input);
  return (referrer && (await firstNotEmployed(q, [referrer]))?.id) ?? null;
}

/**
 * Whether the merchant's yes to be contacted is for the partner who got them. A yes for an
 * invite is asked about here; when that fails, no yes is saved, which never shows a number.
 */
async function contactIsFor(tx: Tx, contact: SignupReferral["contact"], won: { partnerId: string; code?: string | null }): Promise<boolean> {
  if (!contact) return false;
  if ("code" in contact) return contact.code === won.code;
  try {
    return (await sideSave(tx, (sp) => invitePartner(sp, contact.inviteId))) === won.partnerId;
  } catch (error) {
    logServerError("referrals", "could not check whose invite the contact permission is for", { partnerId: won.partnerId }, error);
    return false;
  }
}

/** The employee of a typed code. When that can't be read, one who works here: `claimsFor` asks again. */
async function typedEmployeeOf(tx: Tx, code: string): ReturnType<typeof employeeOfCode> {
  if (!SALES_CODE_RE.test(code)) return null;
  try {
    return await sideSave(tx, (sp) => employeeOfCode(sp, code));
  } catch (error) {
    logServerError("referrals", "could not check whose code was typed", {}, error);
    return { worksToday: true };
  }
}

/**
 * Who a new seller account is saved with: the partner of the typed code, else of the saved
 * link, else the one whose invite is to this login's own confirmed email, with the same
 * refusals. A typed code that can't bring the merchant to its partner changes nothing, and an
 * employee's counts as their link would, opened just now: after every partner. The code of one
 * who doesn't work here today is only kept, for when their days are corrected. An emptied field
 * means no partner at all, so no invite is looked for either. Save all of `saved` with the row.
 * Looking for an invite never stops the sign-up: when it fails there is no partner yet,
 * `signupOrigin` says so, and `finishPartnerLook` looks again.
 */
export async function resolveSignupReferrer(
  tx: Tx,
  input: SignupPerson & Partial<Omit<SignupReferral, "referralCode">> & { referralCode: unknown; origin: SignupOrigin },
): Promise<{ partnerId: string | null; saved: Pick<typeof sellers.$inferInsert, "referralSource"> & { signupOrigin: SQL; partnerContactConsentAt?: SQL } }> {
  const { userId, phone, origin, typedCodes = [], referralSource, contact } = input;
  const link = normalizeReferralCode(input.referralCode);
  const employee: SignupMarks = {};
  const nobody = (marks: SignupMarks = {}) => ({ partnerId: null, saved: { signupOrigin: savedOrigin(userId, { ...origin, ...employee, ...marks }) } });
  const broughtBy = async (partnerId: string, code: string) => {
    const typed = code !== link;
    const yes = await contactIsFor(tx, contact, { partnerId, code });
    return {
      partnerId,
      saved: {
        signupOrigin: savedOrigin(userId, { ...origin, ...employee, ...(typed && { typedCode: true }) }),
        referralSource: typed ? null : referralSource,
        ...(yes && { partnerContactConsentAt: sql`now()` }),
      },
    };
  };
  for (const code of typedCodes) {
    if (code === "") return nobody();
    const partnerId = await resolveReferrerForSignup(tx, { ...input, referralCode: code });
    if (partnerId) return broughtBy(partnerId, code);
    const member = await typedEmployeeOf(tx, code);
    if (member?.worksToday) {
      employee.typedEmployee = code;
      break;
    }
    if (member) employee.typedEmployee ??= code;
  }
  const linked = link && (await resolveReferrerForSignup(tx, { ...input, referralCode: link }));
  if (linked) return broughtBy(linked, link);
  let inviting: Awaited<ReturnType<typeof invitingPartners>>;
  try {
    inviting = await sideSave(tx, (sp) => invitingPartners(sp, { userId, phone, opened: origin.invite }));
  } catch (error) {
    logServerError("referrals", "could not look for a partner's invite", { merchantId: userId }, error);
    return nobody({ partnerLookFailed: true, ...(contact && "inviteId" in contact && { contactInvite: contact.inviteId }) });
  }
  const winner = await firstNotEmployed(tx, inviting);
  if (!winner) return nobody();
  const yes = await contactIsFor(tx, contact, { partnerId: winner.id });
  const { saved } = nobody({ partnerInvite: winner.inviteId });
  return { partnerId: winner.id, saved: { ...saved, ...(yes && { partnerContactConsentAt: sql`now()` }) } };
}

/**
 * Looks for the partner's invite of a merchant whose sign-up couldn't, with the answer of that
 * day, and takes the mark away. Does nothing without the mark, and never replaces a partner.
 * It locks the merchant's row, so two at once save one partner. What fails is thrown and the
 * mark stays: nobody may be given the merchant before this is done.
 */
export async function finishPartnerLook(tx: Tx, merchantId: string): Promise<void> {
  const [merchant] = await tx
    .select({
      referrerId: sellers.referredBySellerId,
      phone: sellers.supportPhone,
      at: sql<string>`coalesce(${sellers.createdAt}, now())::text`,
      opened: sql<string | null>`${sellers.signupOrigin}->>'invite'`,
      contactInvite: sql<string | null>`${sellers.signupOrigin}->>'contactInvite'`,
      emailHash: signupEmailHash({ id: sql`${sellers.id}`, origin: sql`${sellers.signupOrigin}` }),
    })
    .from(sellers)
    .where(and(eq(sellers.id, merchantId), sql`${sellers.signupOrigin} ? 'partnerLookFailed'`))
    .for("update");
  if (!merchant) return;
  const { at, emailHash, opened, contactInvite } = merchant;
  const inviting = merchant.referrerId ? [] : await invitingPartners(tx, { userId: merchantId, phone: merchant.phone ?? "", opened, made: { at, emailHash } });
  const winner = await notEmployedOn(tx, inviting, cairoDate(new Date(at)));
  const marks: SignupMarks = winner ? { partnerInvite: winner.inviteId } : {};
  const allowed = winner && contactInvite !== null && (await invitePartner(tx, contactInvite)) === winner.id;
  await tx
    .update(sellers)
    .set({
      ...(winner && { referredBySellerId: winner.id, referredAt: at }),
      ...(allowed && { partnerContactConsentAt: at }),
      signupOrigin: sql`(${sellers.signupOrigin} - 'partnerLookFailed' - 'contactInvite') || ${JSON.stringify(marks)}::jsonb`,
    })
    .where(eq(sellers.id, merchantId));
  if (winner) await notifyMerchantSignedUp(tx, { partnerId: winner.id, merchantId });
}

/**
 * The merchant's name as the partner sees it, and as a commission keeps it (0242): the main store's, else the account's.
 * `alias` is a fixed sellers alias written in code, never input.
 */
export const merchantNameSql = (alias: "r" | "s") =>
  sql.raw(`coalesce(
    (SELECT st.name FROM stores st WHERE st.seller_id = ${alias}.id AND st.deleted_at IS NULL ORDER BY st.is_primary DESC, st.created_at ASC LIMIT 1),
    nullif(btrim(${alias}.display_name), ''),
    ${alias}.business_name
  )`);
const merchantName = (sellerId: string) => sql<string>`(SELECT ${merchantNameSql("s")} FROM sellers s WHERE s.id = ${sellerId})`;

/**
 * Tells a partner that a merchant they brought signed up, once. Called in the transaction
 * that saves the partner with the seller, right after it. Never stops the sign-up.
 */
export async function notifyMerchantSignedUp(tx: Tx, input: { partnerId: string; merchantId: string }): Promise<void> {
  const { partnerId, merchantId } = input;
  try {
    await tx.transaction(async (sp) => {
      const [row] = await sp.execute<{ name: string }>(sql`SELECT ${merchantName(merchantId)} AS name`);
      await ringPartner(sp, {
        partnerId,
        type: "merchant_signed_up",
        data: { merchantName: row!.name },
        dedupeKey: `merchant_signed_up:${merchantId}`,
      });
    });
  } catch (error) {
    logServerError("referrals", "sign-up bell failed", { partnerId, merchantId }, error);
  }
}

// ---------------------------------------------------------------------------
// Commissions
// ---------------------------------------------------------------------------

/** A top-up that was just marked succeeded, as the referral program needs it. */
export type SucceededTopUp = {
  id: string;
  sellerId: string;
  /** The EGP paid (topUpCommissionBase): the percent base, and `top_up_amount` on the row. */
  amount: string;
  /** What the wallet received (topUpCredit): EGP. */
  credit: { amount: string; currency: "EGP" | "USD" };
};

/**
 * Whether a payment started at `startedAt` is inside the merchant's earning time: a year, or
 * the months an admin set for the partner by then (`merchantTermsSql`). Needs `sellers` in the query.
 */
export const paidInEarningTime = (startedAt: SQL) =>
  sql<boolean>`coalesce(${startedAt}
    < coalesce(${sellers.referredAt}, ${sellers.createdAt}) + make_interval(months => (SELECT terms.months FROM ${merchantTermsSql("sellers", startedAt)} terms)), false)`;

/** What this top-up earns by the terms it was started under, as "100.00". Null: it was started after the merchant's earning time. */
async function percentAmount(tx: Tx, topUp: SucceededTopUp): Promise<string | null> {
  const startedAt = sql`(SELECT t.created_at FROM seller_wallet_top_ups t WHERE t.id = ${topUp.id})`;
  const [terms] = await tx
    .select({ inTime: paidInEarningTime(startedAt), percent: sql<number>`(SELECT terms.percent FROM ${merchantTermsSql("sellers", startedAt)} terms)` })
    .from(sellers)
    .where(eq(sellers.id, topUp.sellerId));
  return terms?.inTime ? fromPiastres(commissionPiastres(topUp.amount, terms.percent)) : null;
}

/**
 * The referrer's reward for a top-up that was just marked succeeded in `tx`.
 * No-op for sellers nobody referred or an admin excluded as fake, and for a
 * partner whose account is closed.
 * - `percent` (live since 2026-12-29): REFERRAL_RATE_PERCENT of this top-up, when it was
 *   started within REFERRAL_EARN_MONTHS of the seller's sign-up, or the partner's own terms
 *   at that moment. A transfer sent in time still earns when an admin approves it later.
 * - `signup_bonus` (switched off): EGP 100 once, when this top-up takes the referred
 *   seller's succeeded top-ups from below EGP 200 to EGP 200 or more.
 * Idempotent: a repeated event finds the row and posts nothing.
 * The write runs in a savepoint: an error there is logged and never stops the top-up.
 */
export async function postReferralCommission(
  tx: Tx,
  topUp: SucceededTopUp,
  program: ReferralProgram = REFERRAL_PROGRAM,
): Promise<{ posted: boolean }> {
  const [seller] = await tx
    .select({
      referrerId: sellers.referredBySellerId,
      excludedAt: sellers.referralExcludedAt,
    })
    .from(sellers)
    .where(eq(sellers.id, topUp.sellerId))
    .limit(1);
  const referrerId = seller?.referrerId;
  // An account an admin excluded as fake earns its referrer nothing more.
  if (!referrerId || seller.excludedAt) return { posted: false };

  const bonus = program === "signup_bonus" ? await signupBonusAmount(tx, topUp) : null;
  if (program === "signup_bonus" && !bonus) return { posted: false };

  try {
    return await tx.transaction(async (sp) => {
      // Locked, so a close at the same moment either gives this money up or comes first and stops it. A referrer
      // with no partner row yet still earns: 0243 adds the row, and after it the foreign key refuses the insert.
      const partner = await lockPartner(sp, referrerId, "share");
      if (partner.status === "closed") return { posted: false };
      // After the lock, so a change of terms at the same moment is either saved by now or starts later than this payment.
      const amount = bonus ?? (await percentAmount(sp, topUp));
      if (!amount) return { posted: false };

      const inserted = await sp
        .insert(referralCommissions)
        .values({
          referrerSellerId: referrerId,
          referredSellerId: topUp.sellerId,
          merchantAccountId: topUp.sellerId,
          merchantName: merchantName(topUp.sellerId),
          topUpId: topUp.id,
          topUpAmount: topUp.amount,
          amount,
          kind: program,
          // Under the partner's lock, so it orders right against a withdrawal, a close and a reopening.
          createdAt: sql`clock_timestamp()`,
        })
        // No target: a repeated event hits `top_up_id`, a second bonus the one-per-seller index (0168).
        .onConflictDoNothing()
        .returning({
          merchantName: referralCommissions.merchantName,
          // Any older row counts, also a cancelled one. The row being written isn't seen here.
          first: sql<boolean>`NOT EXISTS (SELECT 1 FROM referral_commissions older WHERE older.referred_seller_id = ${topUp.sellerId})`,
        });
      const [commission] = inserted;
      if (!commission) return { posted: false };

      // The seller bell belongs to a seller; a partner with no store has none.
      if (partner.sellerStatus !== null) await notifyCommissionEarned(sp, referrerId, amount);
      if (commission.first) {
        await ringPartner(sp, {
          partnerId: referrerId,
          type: "first_payment",
          data: { merchantName: commission.merchantName },
          dedupeKey: `first_payment:${topUp.sellerId}`,
        });
      }
      await ringPartner(sp, {
        partnerId: referrerId,
        type: "commission_earned",
        data: { count: 1, amount },
        dedupeKey: `commission_earned:${cairoToday()}`,
      });
      return { posted: true };
    });
  } catch (error) {
    logServerError("referrals", "commission failed", { topUpId: topUp.id, referrerId }, error);
    return { posted: false };
  }
}

/**
 * "100.00" when this top-up crosses the referred seller's EGP 200 line, else null.
 * Their other succeeded top-ups count in piastres: EGP credits as they are, and
 * the USD credits of top-ups from before the conversion at
 * `billing_settings.egp_conversion_rate` (history). Not retroactive: a seller
 * already at EGP 200 earns nothing.
 */
async function signupBonusAmount(tx: Tx, topUp: SucceededTopUp): Promise<string | null> {
  const result = await tx.execute<{ usd: string; egp: string; rate: string | null }>(sql`
    SELECT
      coalesce(sum(t.credit_amount) FILTER (WHERE t.credit_currency = 'USD' AND t.credit_amount IS NOT NULL), 0)::text AS usd,
      coalesce(sum(t.amount) FILTER (WHERE NOT (coalesce(t.credit_currency, '') = 'USD' AND t.credit_amount IS NOT NULL)), 0)::text AS egp,
      (SELECT b.egp_conversion_rate::text FROM billing_settings b WHERE b.id) AS rate
    FROM seller_wallet_top_ups t
    WHERE t.seller_id = ${topUp.sellerId} AND t.status = 'succeeded' AND t.id <> ${topUp.id}
  `);
  const row = (result as unknown as { usd: string; egp: string; rate: string | null }[])[0];
  const rate = row?.rate ? Number(row.rate) : null;
  const beforePiastres = topUpsPiastres({ usdCredited: row?.usd ?? "0", egpCredited: row?.egp ?? "0", rate });
  // The credit is EGP since 0217; a USD one (never posted now) is converted like the history above.
  const thisPiastres = topUpsPiastres({
    usdCredited: topUp.credit.currency === "USD" ? topUp.credit.amount : "0",
    egpCredited: topUp.credit.currency === "EGP" ? topUp.credit.amount : "0",
    rate,
  });
  if (beforePiastres === null || thisPiastres === null) return null;
  return signupBonusCrossed({ beforePiastres, thisPiastres }) ? fromPiastres(REFERRAL_SIGNUP_BONUS_PIASTRES) : null;
}

/**
 * One bell row per referrer per Cairo day, counting the commissions and
 * adding their amounts. In its own savepoint: the bell never costs the commission.
 */
async function notifyCommissionEarned(tx: Tx, referrerId: string, amount: string): Promise<void> {
  try {
    await tx.transaction(async (sp) => {
      await sp.execute(sql`
        INSERT INTO seller_notifications (seller_id, type, data, dedupe_key)
        VALUES (
          ${referrerId}, 'referral_commission_earned',
          jsonb_build_object('count', 1, 'amount', ${amount}::numeric(10,2)::text),
          'referral_commission_earned:' || to_char(now() AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD')
        )
        ON CONFLICT (seller_id, dedupe_key) DO UPDATE SET
          data = jsonb_build_object(
            'count', coalesce((seller_notifications.data->>'count')::int, 1) + 1,
            'amount', (coalesce((seller_notifications.data->>'amount')::numeric, 0) + ${amount}::numeric)::numeric(10,2)::text
          ),
          read_at = NULL,
          created_at = now()
      `);
    });
  } catch (error) {
    console.error("[referrals] commission notification failed", error);
  }
}

/**
 * A referred seller's succeeded top-ups in EGP, as numeric SQL: EGP credits as they
 * are, USD credits (history) at `egp_conversion_rate` (a NULL rate leaves them out of the sum, so no bonus is guessed
 * from them). `alias` is a fixed sellers alias written in code, never input.
 */
export function toppedUpEgpSql(alias: "r") {
  return sql.raw(`(SELECT round(coalesce(sum(CASE WHEN t.credit_currency = 'USD' AND t.credit_amount IS NOT NULL
      THEN t.credit_amount * (SELECT b.egp_conversion_rate FROM billing_settings b WHERE b.id)
      ELSE t.amount END), 0), 2)
    FROM seller_wallet_top_ups t WHERE t.seller_id = ${alias}.id AND t.status = 'succeeded')`);
}

/**
 * Sellers who signed up through the referrer's link, and those who have paid
 * (any succeeded top-up), both without accounts an admin marked fake.
 */
export async function getReferralCounts(q: Queryable, referrerId: string): Promise<{ referred: number; qualified: number }> {
  const result = await q.execute<{ referred: number; qualified: number }>(sql`
    SELECT
      count(*)::int AS referred,
      (count(*) FILTER (WHERE EXISTS (SELECT 1 FROM seller_wallet_top_ups t WHERE t.seller_id = r.id AND t.status = 'succeeded')))::int AS qualified
    FROM sellers r
    WHERE r.referred_by_seller_id = ${referrerId} AND r.referral_excluded_at IS NULL
  `);
  const row = (result as unknown as { referred: number; qualified: number }[])[0];
  return { referred: Number(row?.referred ?? 0), qualified: Number(row?.qualified ?? 0) };
}

// ---------------------------------------------------------------------------
// Seller page (/earn)
// ---------------------------------------------------------------------------

/** The seller's share code, created on first use. Null for a closed partner. */
export async function getOrCreateReferralCode(sellerId: string, q: Queryable = db): Promise<string | null> {
  return (await ensureSellerPartner(sellerId, q))?.code ?? null;
}

export type ReferralRow = {
  storeName: string | null;
  signedUpAt: string | null;
  stores: number;
  /** EGP of succeeded top-ups: EGP credits as they are, old USD credits at `egp_conversion_rate` (what /earn shows). */
  toppedUpEgp: string;
  /** EGP earned from this seller: the percentage, plus an older bonus or older commissions. */
  commission: string;
};

export type ReferralPayoutView = {
  id: string;
  amount: string;
  method: PayoutDestination["method"];
  destination: string;
  status: "requested" | "paid" | "rejected";
  reference: string | null;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

export type ReferralOverview = {
  code: string;
  earned: string;
  paid: string;
  available: string;
  counts: { referred: number; qualified: number };
  blockReason: WithdrawBlockReason | null;
  openPayout: ReferralPayoutView | null;
  payouts: ReferralPayoutView[];
  referrals: ReferralRow[];
};

function toPayoutView(row: typeof referralPayouts.$inferSelect): ReferralPayoutView {
  const parsed = payoutRequestSchema.safeParse(row.destination);
  return {
    id: row.id,
    amount: row.amount,
    method: row.method as PayoutDestination["method"],
    destination: parsed.success ? maskDestination(parsed.data) : "",
    status: row.status as ReferralPayoutView["status"],
    reference: row.reference,
    rejectionReason: row.rejectionReason,
    createdAt: row.createdAt,
    reviewedAt: row.reviewedAt,
  };
}

export async function getReferralOverview(sellerId: string, q: Queryable = db): Promise<ReferralOverview | null> {
  const code = await getOrCreateReferralCode(sellerId, q);
  if (!code) return null;
  const [seller] = await q
    .select({ status: sellers.status, partnerStatus: partners.status })
    .from(sellers)
    .innerJoin(partners, eq(partners.id, sellers.id))
    .where(eq(sellers.id, sellerId))
    .limit(1);
  if (!seller) return null;

  const [money, counts, payoutRows, referralRows] = await Promise.all([
    getPartnerBalance(q, sellerId),
    getReferralCounts(q, sellerId),
    q
      .select()
      .from(referralPayouts)
      .where(eq(referralPayouts.referrerSellerId, sellerId))
      .orderBy(sql`${referralPayouts.createdAt} DESC`)
      .limit(20),
    q.execute<{ store_name: string | null; signed_up_at: string | null; stores: number; topped_up_egp: string; commission: string }>(sql`
      SELECT
        (SELECT st.name FROM stores st WHERE st.seller_id = r.id AND st.deleted_at IS NULL
          ORDER BY st.is_primary DESC, st.created_at ASC LIMIT 1) AS store_name,
        coalesce(r.referred_at, r.created_at)::text AS signed_up_at,
        (SELECT count(*)::int FROM stores st WHERE st.seller_id = r.id AND st.deleted_at IS NULL) AS stores,
        ${toppedUpEgpSql("r")}::text AS topped_up_egp,
        coalesce((SELECT sum(c.amount) FROM referral_commissions c
          WHERE c.referred_seller_id = r.id AND c.referrer_seller_id = ${sellerId} AND c.status = 'earned'), 0)::text AS commission
      FROM sellers r
      WHERE r.referred_by_seller_id = ${sellerId}
      ORDER BY coalesce(r.referred_at, r.created_at) DESC
      LIMIT 200
    `),
  ]);

  const payouts = payoutRows.map(toPayoutView);
  const openPayout = payouts.find((p) => p.status === "requested") ?? null;

  return {
    code,
    earned: fromPiastres(money.earned),
    paid: fromPiastres(money.paid),
    available: fromPiastres(money.available),
    counts,
    blockReason: withdrawBlockReason({
      available: money.available,
      hasOpenRequest: Boolean(openPayout),
      sellerStatus: seller.partnerStatus === "active" ? (seller.status ?? "pending") : "suspended",
    }),
    openPayout,
    payouts,
    referrals: (referralRows as unknown as { store_name: string | null; signed_up_at: string | null; stores: number; topped_up_egp: string; commission: string }[]).map(
      (r) => ({
        storeName: r.store_name,
        signedUpAt: r.signed_up_at,
        stores: Number(r.stores),
        toppedUpEgp: fromPiastres(toPiastres(r.topped_up_egp)),
        commission: fromPiastres(toPiastres(r.commission)),
      }),
    ),
  };
}

/** Seller bell row for a payout decision (used by Admin). Never blocks the decision. */
export async function notifyPayoutDecision(
  tx: Tx,
  input: { sellerId: string; payoutId: string; decision: "paid" | "rejected"; amount: string; reason?: string | null },
): Promise<void> {
  try {
    await tx.transaction(async (sp) => {
      await sp
        .insert(sellerNotifications)
        .values({
          sellerId: input.sellerId,
          type: input.decision === "paid" ? "referral_payout_paid" : "referral_payout_rejected",
          data: { amount: input.amount, payoutId: input.payoutId, ...(input.reason ? { reason: input.reason } : {}) },
          dedupeKey: `referral_payout_${input.decision}:${input.payoutId}`,
        })
        .onConflictDoNothing();
    });
  } catch (error) {
    console.error("[referrals] payout notification failed", error);
  }
}
