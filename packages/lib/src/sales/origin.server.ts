/**
 * Where every merchant came from, who owns them and which employee is credited (ROADMAP.md
 * F-202d, 0248). Server-only.
 *
 * - `recordAcquisition` runs in the transaction that creates the seller, in its own
 *   savepoint. It never stops the sign-up: what it needs is on the `sellers` row
 *   (`signup_origin`), and `repairAcquisitions` saves later what failed, the same.
 * - A partner is whoever `sellers.referred_by_seller_id` names. Nothing here changes that
 *   column, a commission or anything else a partner sees, with one exception: when the
 *   sign-up couldn't look for a partner's invite, `finishPartnerLook` does it first.
 * - Credits are counted from `sales_credits` only, never from who owns a merchant now.
 */
import {
  and, asc, db, eq, gte, inArray, isNull, merchantAcquisitionEvents, merchantAcquisitions, merchantFirstPayments, ne, notInArray, or, partners, platformSwitches, referralCommissions, salesCredits, salesMembers, sellers, sql,
} from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import type { SQL } from "drizzle-orm";
import { z } from "zod";
import { writeAdminAudit } from "../admin/guard.server";
import { cairoDate } from "../emails/seller-insights.lib";
import { finishPartnerLook, merchantNameSql, paidInEarningTime, partnerClosedAt } from "../referrals/referrals.server";
import { waitingTopUpEarns } from "../partners/terms.server";
import { parseInput, salesChange, SalesError, withoutValues, type Queryable, type Result, type SalesErrorCode, type Tx } from "./access.server";
import { closedMonths } from "./closed-months.server";
import { firstState } from "./credits.server";
import { employedOn, worked } from "./employment.server";
import { merchantInvitesSql, signupEmailHash, useInvite, type ValidInvite } from "./invites/claims.server";
import { reasonText } from "./input.lib";
import { hasLead, leadClaim, leadContactedBy, markLeadFor } from "./leads/system.server";
import { cairoMonth, nextMonth } from "./month.lib";
import { parseSignupOrigin, sourceOf, type AcquisitionSource, type SignupOrigin } from "./origin.lib";
import { asEmails, asPhones, isOwnShop } from "./own-shop.server";
import { lockMember, ownPeople } from "./plans.server";
import { REPAIR_LIMIT, REPAIR_PAGE, repairMissing, sideSave } from "./side-save.server";
import { hashOf } from "./token.server";

/** Its `changed_at`, written by 0248, is when this started. */
const START_KEY = "sales_origin_repair";

export type Merchant = {
  id: string;
  name: string;
  registeredAt: Date;
  origin: SignupOrigin;
  partnerId: string | null;
  /** The partner's invite that brought them, saved by the sign-up. Null: their code or link did, or no partner. */
  partnerInviteId: string | null;
  /** The sign-up couldn't look for a partner's invite: `partnerId` isn't known yet. */
  partnerLookFailed: boolean;
  /** Their partner's code was typed at the sign-up; false: a link brought it. */
  typedCode: boolean;
  /** An employee's code typed at the sign-up. */
  typedEmployee: string | null;
  /** Every invite to their address that was good when they registered: the opened one first, then the oldest. */
  invites: ValidInvite[];
  emails: string[];
  phones: string[];
  /** The hash of the confirmed email they signed up with (`signupEmailHash`), or null. */
  emailHash: string | null;
  /** False: no lead has or had their confirmed email. Asked here, so such a merchant costs no query more. */
  mayHaveLead: boolean;
};

/** Somebody with a right to a new merchant. */
export type Claim = { source: AcquisitionSource; method: "code" | "link" | "invite" | "email" | "lead"; inviteId?: string; leadId?: string } & (
  | { kind: "partner"; partnerId: string }
  | { kind: "employee"; memberId: string }
);

export async function readMerchant(q: Queryable, merchantId: string): Promise<Merchant | null> {
  const emailHash = signupEmailHash({ id: sql`s.id`, origin: sql`s.signup_origin` });
  const [row] = await q.execute<{
    name: string;
    at: Date | string;
    origin: unknown;
    partner_id: string | null;
    partner_invite: string | null;
    look_failed: boolean;
    typed_code: boolean;
    typed_employee: string | null;
    invites: ValidInvite[];
    support_email: string | null;
    email: string | null;
    login_email: string | null;
    support_phone: string | null;
    phone: string | null;
    email_hash: string | null;
    has_lead: boolean;
  }>(sql`
    SELECT ${merchantNameSql("s")} AS name, coalesce(s.created_at, now()) AS at, s.signup_origin AS origin, s.referred_by_seller_id AS partner_id,
           s.signup_origin->>'partnerInvite' AS partner_invite, coalesce(s.signup_origin ? 'partnerLookFailed', false) AS look_failed, coalesce(s.signup_origin ? 'typedCode', false) AS typed_code,
           s.signup_origin->>'typedEmployee' AS typed_employee, ${merchantInvitesSql} AS invites,
           s.support_email, u.email, (SELECT au.email FROM auth.users au WHERE au.id = s.id) AS login_email, s.support_phone, u.phone,
           ${emailHash} AS email_hash, ${hasLead(sql`(SELECT lower(au.email) FROM auth.users au WHERE au.id = s.id)`, emailHash)} AS has_lead
      FROM sellers s LEFT JOIN users u ON u.id = s.id
     WHERE s.id = ${merchantId}`);
  if (!row) return null;
  return {
    id: merchantId,
    name: row.name,
    registeredAt: new Date(row.at),
    origin: parseSignupOrigin(row.origin),
    partnerId: row.partner_id,
    partnerInviteId: row.partner_id && row.partner_invite,
    partnerLookFailed: row.look_failed,
    typedCode: row.typed_code,
    typedEmployee: row.typed_employee,
    invites: row.invites,
    emails: asEmails(row.support_email, row.email, row.login_email),
    phones: asPhones(row.support_phone, row.phone),
    emailHash: row.email_hash,
    // When they changed their email since, only its hash is known: `leadClaim` looks.
    mayHaveLead: row.email_hash !== null && (row.has_lead || hashOf(row.login_email?.toLowerCase() ?? "") !== row.email_hash),
  };
}

/**
 * Everyone with a claim to a new merchant, the strongest first (spec, section 8): a
 * partner's code or link, a partner's invite, an employee's invite, an employee's typed code,
 * else their link, then the owner of a lead who contacted them. The sign-up chose the partner already.
 */
export async function claimsFor(q: Queryable, merchant: Merchant): Promise<Claim[]> {
  const claims: Claim[] = [];
  if (merchant.partnerId) {
    const how = merchant.partnerInviteId ? ({ source: "partner_invite", method: "invite", inviteId: merchant.partnerInviteId } as const) : ({ source: "partner_link", method: merchant.typedCode ? "code" : "link" } as const);
    claims.push({ kind: "partner", partnerId: merchant.partnerId, ...how });
  }
  const invites = merchant.invites.filter((invite) => invite.kind === "employee");
  if (invites.length) {
    const members = await q
      .select({ id: salesMembers.id, userId: salesMembers.userId, email: salesMembers.email, phone: salesMembers.phone })
      .from(salesMembers)
      .where(and(inArray(salesMembers.id, invites.map((invite) => invite.senderId)), employedOn(cairoDate(merchant.registeredAt))));
    for (const invite of invites) {
      const member = members.find(({ id }) => id === invite.senderId);
      if (!member || (await isOwnShop(q, member, merchant))) continue;
      claims.push({ kind: "employee", memberId: member.id, source: "employee_invite", method: "invite", inviteId: invite.id });
      break;
    }
  }
  for (const [code, method] of [[merchant.typedEmployee, "code"], [merchant.origin.emp, "link"]] as const) {
    if (!code) continue;
    const [member] = await q
      .select({ id: salesMembers.id, userId: salesMembers.userId, email: salesMembers.email, phone: salesMembers.phone })
      .from(salesMembers)
      .where(and(eq(salesMembers.referralCode, code), employedOn(cairoDate(merchant.registeredAt))))
      .limit(1);
    if (!member || (await isOwnShop(q, member, merchant))) continue;
    claims.push({ kind: "employee", memberId: member.id, source: "employee_link", method });
    break;
  }
  const lead = merchant.mayHaveLead ? await leadClaim(q, merchant) : null;
  if (lead) claims.push(lead);
  return claims;
}

/** The month a credit counts in: the event's own, or the next open one when that is already closed. */
async function creditMonth(q: Queryable, memberId: string, at: Date): Promise<{ month: string; note: string | null }> {
  const own = cairoMonth(at);
  const closed = await closedMonths(q, memberId);
  let month = own;
  while (closed.has(month)) month = nextMonth(month);
  return { month, note: month === own ? null : `Belongs to ${own}, which was already closed` };
}

/**
 * Gives an employee one credit. False: somebody has the merchant's live credit of this kind
 * already. A rejected one doesn't count here: a sign-up and a payment ask only once, when
 * they save their own row, and an admin may give the credit to the right person.
 */
export async function addCredit(
  tx: Tx,
  credit: {
    memberId: string;
    merchantId: string;
    kind: "registered" | "paying";
    /** When the merchant registered or paid, as the database wrote it. */
    at: string;
    state: "pending" | "approved";
    flag?: "account_deletion" | null;
    by?: { actorId: string; reason: string };
  },
): Promise<boolean> {
  const { month, note } = await creditMonth(tx, credit.memberId, new Date(credit.at));
  const added = await tx
    .insert(salesCredits)
    .values({
      memberId: credit.memberId,
      kind: credit.kind,
      merchantAccountId: credit.merchantId,
      eventAt: credit.at,
      month,
      state: credit.state,
      flag: credit.flag,
      note,
      reason: credit.by?.reason,
      approvedAt: credit.state === "approved" ? sql`now()` : null,
      // One that still waits isn't decided yet, whoever gave it.
      ...(credit.by && credit.state === "approved" && { decidedBy: credit.by.actorId, decidedAt: sql`now()` }),
    })
    .onConflictDoNothing()
    .returning({ id: salesCredits.id });
  return added.length > 0;
}

/** A registration needs no waiting time. */
const creditRegistration = (tx: Tx, credit: { memberId: string; merchantId: string; at: Date; by?: { actorId: string; reason: string } }) =>
  addCredit(tx, { ...credit, at: credit.at.toISOString(), kind: "registered", state: "approved" });

/** Saves the merchant's origin, owner and credit once, and returns them with the lead that won them, or lost to a partner. Null: it was there already, or there is no such merchant. */
async function saveAcquisition(tx: Tx, merchantId: string): Promise<{ merchant: Merchant; leadId: string | null } | null> {
  let merchant = await readMerchant(tx, merchantId);
  if (merchant?.partnerLookFailed) {
    await finishPartnerLook(tx, merchantId);
    merchant = await readMerchant(tx, merchantId);
  }
  if (!merchant) return null;
  const claims = await claimsFor(tx, merchant);
  const [winner] = claims;
  const lost = winner?.kind === "partner" ? claims.find((claim) => claim.kind === "employee") : undefined;
  // Also the lead of the employee a partner won from.
  const leadId = (lost ?? winner)?.leadId ?? null;
  const touch = merchant.origin.src ?? null;
  const added = await tx
    .insert(merchantAcquisitions)
    .values({
      merchantAccountId: merchant.id,
      merchantName: merchant.name,
      registeredAt: merchant.registeredAt.toISOString(),
      source: winner?.source ?? sourceOf(touch),
      method: winner?.method ?? null,
      firstSeenAt: touch?.at ?? null,
      landingPath: touch?.path ?? null,
      utmSource: touch?.utm.source ?? null,
      utmMedium: touch?.utm.medium ?? null,
      utmCampaign: touch?.utm.campaign ?? null,
      utmContent: touch?.utm.content ?? null,
      utmTerm: touch?.utm.term ?? null,
      referringSite: touch?.ref ?? null,
      adNetwork: touch?.ad ?? null,
      ownerKind: winner?.kind ?? "none",
      ownerPartnerId: winner?.kind === "partner" ? winner.partnerId : null,
      ownerMemberId: winner?.kind === "employee" ? winner.memberId : null,
      inviteId: winner?.inviteId ?? null,
      leadId,
      // The source of a lead's claim is the first touch, which would say nothing of why this employee.
      ...(lost?.kind === "employee" && { conflictMemberId: lost.memberId, conflictSource: lost.method === "lead" ? "lead" : lost.source }),
    })
    .onConflictDoNothing()
    .returning({ id: merchantAcquisitions.merchantAccountId });
  if (!added.length) return null;
  // Also the invite of a partner whose link won, and of the employee a partner won from: their lists say who signed up.
  for (const invite of merchant.invites) {
    if (claims.some((claim) => claim.inviteId === invite.id || (claim.kind === "partner" && claim.partnerId === invite.senderId))) await useInvite(tx, { inviteId: invite.id, merchantAccountId: merchant.id });
  }
  if (winner?.kind === "employee") await creditRegistration(tx, { memberId: winner.memberId, merchantId: merchant.id, at: merchant.registeredAt });
  return { merchant, leadId };
}

/**
 * Merchants who signed up from this employee's link, code, invite or lead on a day that wrongly didn't count:
 * they have no owner, and now get the one the sign-up would have given them. Not a move, so
 * no event. One a partner has, or an admin moved, stays as it is. Returns their ids.
 */
export async function claimLostSignUps(tx: Tx, memberId: string, registered: SQL): Promise<string[]> {
  const lost = await tx
    .select({ id: merchantAcquisitions.merchantAccountId })
    .from(merchantAcquisitions)
    .innerJoin(sellers, eq(sellers.id, merchantAcquisitions.merchantAccountId))
    .innerJoin(salesMembers, eq(salesMembers.id, memberId))
    .where(
      and(
        eq(merchantAcquisitions.ownerKind, "none"),
        registered,
        sql`(${salesMembers.referralCode} IN (${sellers.signupOrigin}->>'emp', ${sellers.signupOrigin}->>'typedEmployee') OR EXISTS (
          SELECT 1 FROM merchant_invites i
           WHERE i.email_hash = ${signupEmailHash({ id: sql`${sellers.id}`, origin: sql`${sellers.signupOrigin}` })} AND i.sender_kind = 'employee' AND i.sender_id = ${salesMembers.id})
          OR ${leadContactedBy(memberId, signupEmailHash({ id: sql`${sellers.id}`, origin: sql`${sellers.signupOrigin}` }))})`,
        sql`NOT EXISTS (SELECT 1 FROM ${merchantAcquisitionEvents} e WHERE e.merchant_account_id = ${merchantAcquisitions.merchantAccountId})`,
      ),
    )
    .for("update", { of: merchantAcquisitions });
  const claimed: string[] = [];
  for (const { id } of lost) {
    const merchant = await readMerchant(tx, id);
    const [winner] = merchant ? await claimsFor(tx, merchant) : [];
    if (winner?.kind !== "employee" || winner.memberId !== memberId) continue;
    await tx
      .update(merchantAcquisitions)
      .set({ ownerKind: "employee", ownerMemberId: memberId, source: winner.source, method: winner.method, inviteId: winner.inviteId ?? null, leadId: winner.leadId ?? null, updatedAt: sql`now()` })
      .where(eq(merchantAcquisitions.merchantAccountId, id));
    if (winner.inviteId) await useInvite(tx, { inviteId: winner.inviteId, merchantAccountId: id });
    claimed.push(id);
  }
  return claimed;
}

/**
 * Saves where a merchant came from. Call it last in the transaction that creates the
 * seller. It waits for nobody and never throws: what fails is logged, and the daily
 * repair saves it, with the same answer. A failed read of their lead is such a failure: their
 * whole origin waits. Marking the lead has a savepoint of its own, so that can't undo the owner.
 */
export async function recordAcquisition(tx: Tx, merchantId: string): Promise<void> {
  try {
    const saved = await sideSave(tx, (sp) => saveAcquisition(sp, merchantId));
    // An invite is tied to the merchant only now, and may be the one way to find their lead.
    if (saved && (saved.merchant.mayHaveLead || saved.merchant.invites.length)) await markLeadFor(tx, merchantId, "registered", saved.leadId);
  } catch (error) {
    logServerError("sales", "merchant origin not saved, the daily repair will", { merchantId }, withoutValues(error));
  }
}

/** Merchants made since 0248 ran whose origin isn't saved. */
const missingOrigins = (q: Queryable, only?: SQL) =>
  q
    .select({ id: sellers.id })
    .from(sellers)
    .innerJoin(platformSwitches, eq(platformSwitches.key, START_KEY))
    .leftJoin(merchantAcquisitions, eq(merchantAcquisitions.merchantAccountId, sellers.id))
    .where(and(gte(sellers.createdAt, platformSwitches.changedAt), isNull(merchantAcquisitions.merchantAccountId), only))
    .orderBy(asc(sellers.createdAt));

/**
 * Saves one merchant's origin when the sign-up couldn't. Read it again afterwards: the
 * repair may have saved it at this very moment. Still none: they signed up before 0248 ran.
 */
export async function saveMissingOrigin(tx: Tx, merchantId: string): Promise<void> {
  const [missing] = await missingOrigins(tx, eq(sellers.id, merchantId));
  if (missing) await saveAcquisition(tx, merchantId);
}

/**
 * Saves the origins that failed at sign-up: same owner, same month, as it would have been
 * then. Run it before `repairMissingCommissions`: a partner found late may have earned. Only for merchants made since 0248 ran.
 */
export async function repairAcquisitions(limit: number = REPAIR_LIMIT, page: number = REPAIR_PAGE): Promise<number> {
  return repairMissing(
    { limit, page },
    (skip, count) => missingOrigins(db, skip.length ? notInArray(sellers.id, skip) : undefined).limit(count),
    async (id) => (await sideSave(db, (tx) => saveAcquisition(tx, id))) !== null,
    (id, error) => logServerError("sales", "merchant origin repair failed", { merchantId: id }, withoutValues(error)),
  );
}

/* --------------------------------------------------------- moving a merchant */

const moveSchema = z.strictObject({
  merchantAccountId: z.uuid(),
  memberId: z.uuid(),
  credit: z.strictObject({ registered: z.boolean(), paying: z.boolean() }),
  reason: reasonText,
  /** Why an employee is credited although a partner still earns from this merchant. */
  doubleReward: z.strictObject({ reason: reasonText }).optional(),
});
export type MoveMerchantInput = z.input<typeof moveSchema>;
type CreditKind = "registered" | "paying";

/**
 * Those of these merchants a partner still earns from, when they pay or when a top-up that waits is confirmed; `partnerId`: this partner.
 * The moment of asking, not of the transaction: a move waits for a change of terms being saved.
 */
export async function earningFrom(q: Queryable, merchantIds: string[], partnerId?: string): Promise<string[]> {
  if (!merchantIds.length) return [];
  const rows = await q
    .select({ id: sellers.id })
    .from(sellers)
    .innerJoin(partners, eq(partners.id, sellers.referredBySellerId))
    .where(and(inArray(sellers.id, merchantIds), partnerId ? eq(partners.id, partnerId) : undefined, isNull(sellers.referralExcludedAt), ne(partners.status, "closed"), or(paidInEarningTime(sql`(SELECT clock_timestamp())`), waitingTopUpEarns("sellers"))));
  return rows.map((row) => row.id);
}
const partnerEarns = async (q: Queryable, merchantId: string): Promise<boolean> => (await earningFrom(q, [merchantId])).length > 0;

/**
 * Whether a partner earned from this payment on the day itself, by the rules of the
 * commission (its earning time goes by when the top-up was started), so a payment saved days
 * later gets the same answer. No commission is read.
 */
export async function partnerEarnedFrom(q: Queryable, payment: { merchantAccountId: string; topUpId: string; creditedAt: string }): Promise<boolean> {
  const at = sql`${payment.creditedAt}::timestamptz`;
  const [row] = await q
    .select({
      earned: sql<boolean>`(${sellers.referralExcludedAt} IS NULL OR ${sellers.referralExcludedAt} > ${at})
        AND NOT ${partnerClosedAt(at)}
        AND ${paidInEarningTime(sql`(SELECT t.created_at FROM seller_wallet_top_ups t WHERE t.id = ${payment.topUpId})`)}`,
    })
    .from(sellers)
    .innerJoin(partners, eq(partners.id, sellers.referredBySellerId))
    .where(eq(sellers.id, payment.merchantAccountId));
  return row?.earned === true;
}

/** Why a registration can't be credited to this employee: from before 0248 ran, or on a day they didn't work here. */
async function registrationRefusal(q: Queryable, memberId: string, at: Date): Promise<"before_start" | "not_employed" | null> {
  const [row] = await q
    .select({
      started: sql<boolean>`coalesce((SELECT changed_at <= ${at.toISOString()}::timestamptz FROM platform_switches WHERE key = ${START_KEY}), false)`,
      employed: employedOn(cairoDate(at)),
    })
    .from(salesMembers)
    .where(eq(salesMembers.id, memberId));
  if (!row?.started) return "before_start";
  return row.employed ? null : "not_employed";
}

/** The merchant's first payment, when an employee can still be credited for it. */
async function creditablePayment(q: Queryable, merchantId: string, memberId: string) {
  const [payment] = await q.select().from(merchantFirstPayments).where(eq(merchantFirstPayments.merchantAccountId, merchantId));
  if (!payment) throw new SalesError("no_payment");
  if (!payment.rewardable) throw new SalesError("paid_before_start");
  if (!(await worked(q, memberId, new Date(payment.creditedAt)))) throw new SalesError("not_employed");
  return payment;
}

/** What `moveMerchant` would answer now. A code is why it would refuse; null: it wouldn't. */
export type MovePreview = {
  /** Nothing can be given: they left, or it is their own shop. */
  refused: SalesErrorCode | null;
  /** They have the merchant already, so only a credit would change something. */
  isTheirs: boolean;
  registered: CreditPreview;
  paying: CreditPreview;
  /** A partner still earns from what this merchant pays, also after the move. */
  partnerEarns: boolean;
  /** They haven't paid yet, and when they do the partner earns: the employee is credited only if rewarding both is approved (`doubleReward`, which needs no credit beside it). */
  needsApproval: boolean;
};
/** `month`: the Cairo month the credit counts in, or null when it is refused. */
type CreditPreview = { refused: SalesErrorCode | null; rewardsTwice: boolean; month: string | null };

/**
 * What giving this merchant to this employee would credit, and what it can't: the rules of
 * `moveMerchant`, which decides again when it is done. Only reads. Whether the admin may
 * decide about them isn't asked here.
 */
export async function previewMove(q: Queryable, { merchantAccountId, memberId }: { merchantAccountId: string; memberId: string }): Promise<MovePreview> {
  const [member] = await q.select().from(salesMembers).where(eq(salesMembers.id, memberId));
  const [origin] = await q.select().from(merchantAcquisitions).where(eq(merchantAcquisitions.merchantAccountId, merchantAccountId));
  const merchant = await readMerchant(q, merchantAccountId);
  if (!member || (!origin && !merchant)) throw new SalesError("not_found");
  const live = await q
    .select({ kind: salesCredits.kind })
    .from(salesCredits)
    .where(and(eq(salesCredits.merchantAccountId, merchantAccountId), ne(salesCredits.state, "rejected")));
  const taken = (kind: CreditKind) => (live.some((credit) => credit.kind === kind) ? "credit_exists" : null);
  const payment = await creditablePayment(q, merchantAccountId, memberId).catch((error) => {
    if (error instanceof SalesError) return error.code;
    throw error;
  });
  const isPayment = typeof payment !== "string";
  const isTheirs = origin?.ownerMemberId === memberId;
  const approved = isTheirs && origin.doubleRewardAt !== null;
  const earns = await partnerEarns(q, merchantAccountId);
  const registeredAt = origin ? new Date(origin.registeredAt) : merchant!.registeredAt;
  const registeredRefusal = (await registrationRefusal(q, memberId, registeredAt)) ?? taken("registered");
  const payingRefusal = isPayment ? taken("paying") : payment;
  const monthOf = async (at: Date) => (await creditMonth(q, memberId, at)).month;
  return {
    refused: member.status === "ended" ? "ended" : merchant && (await isOwnShop(q, member, merchant)) ? "own_shop" : null,
    isTheirs,
    registered: {
      refused: registeredRefusal,
      rewardsTwice: earns && !approved,
      month: registeredRefusal ? null : await monthOf(registeredAt),
    },
    paying: {
      refused: payingRefusal,
      rewardsTwice: !approved && (earns || (isPayment && (await partnerEarnedFrom(q, payment)))),
      month: isPayment && !payingRefusal ? await monthOf(new Date(payment.creditedAt)) : null,
    },
    partnerEarns: earns,
    needsApproval: earns && !approved && payment === "no_payment",
  };
}

/**
 * An admin approved that these merchants reward their partner too, who earns from them again:
 * saved as `moveMerchant` saves it, so a first payment still to come credits the employee as
 * well (`ownerAt`). One without an employee, or approved for this one before, changes nothing.
 * Hold the team's lock. False, and nothing is saved: one is of the admin or their team.
 */
export async function approveDoubleReward(tx: Tx, { actorId, merchantIds, reason }: { actorId: string; merchantIds: string[]; reason: string }): Promise<boolean> {
  if (!merchantIds.length) return true;
  const held = await tx
    .select({ merchantId: merchantAcquisitions.merchantAccountId, memberId: merchantAcquisitions.ownerMemberId, approvedAt: merchantAcquisitions.doubleRewardAt })
    .from(merchantAcquisitions)
    .where(and(inArray(merchantAcquisitions.merchantAccountId, merchantIds), eq(merchantAcquisitions.ownerKind, "employee")))
    .orderBy(asc(merchantAcquisitions.merchantAccountId))
    .for("update");
  const waiting = held.filter(({ approvedAt }) => approvedAt === null);
  if (!waiting.length) return true;
  const own = await ownPeople(tx, actorId);
  const owners = await tx.select().from(salesMembers).where(inArray(salesMembers.id, waiting.map(({ memberId }) => memberId!)));
  if (owners.some((member) => own.isOwn(member) || own.isOwnTeam(member))) return false;
  await tx
    .update(merchantAcquisitions)
    .set({ doubleRewardBy: actorId, doubleRewardReason: reason, doubleRewardAt: sql`now()`, updatedAt: sql`now()` })
    .where(inArray(merchantAcquisitions.merchantAccountId, waiting.map(({ merchantId }) => merchantId)));
  await tx.insert(merchantAcquisitionEvents).values(
    waiting.map(({ merchantId, memberId }) => ({
      merchantAccountId: merchantId,
      fromKind: "employee",
      fromMemberId: memberId,
      toKind: "employee",
      toMemberId: memberId,
      credited: [],
      madeBy: "admin",
      actorId,
      reason,
      createdAt: sql`clock_timestamp()`,
      doubleRewardReason: reason,
    })),
  );
  return true;
}

/** Whether a partner earns from this merchant, earned from the first payment, or has a commission for them that stands. */
async function partnerRewarded(q: Queryable, merchantId: string): Promise<boolean> {
  if (await partnerEarns(q, merchantId)) return true;
  // By `merchant_account_id`: the commission outlives the merchant's account.
  if ((await q.$count(referralCommissions, and(eq(referralCommissions.merchantAccountId, merchantId), eq(referralCommissions.status, "earned")))) > 0) return true;
  const [payment] = await q.select().from(merchantFirstPayments).where(eq(merchantFirstPayments.merchantAccountId, merchantId));
  return payment !== undefined && (await partnerEarnedFrom(q, payment));
}

/**
 * A rejected credit of this employee is taken back (ruling L-43): refused while a partner is
 * rewarded for the merchant too, unless an admin approved both, now or before for this
 * employee. True: they approved it now. Hold the team's lock.
 */
export async function approveCreditTakenBack(
  tx: Tx,
  { actorId, merchantId, member, doubleReward }: { actorId: string; merchantId: string; member: typeof salesMembers.$inferSelect; doubleReward?: { reason: string } },
): Promise<boolean> {
  const [origin] = await tx.select().from(merchantAcquisitions).where(eq(merchantAcquisitions.merchantAccountId, merchantId)).for("update");
  const isTheirs = origin !== undefined && origin.ownerMemberId === member.id;
  if (isTheirs && origin.doubleRewardAt) return false;
  if (!(await partnerRewarded(tx, merchantId))) return false;
  if (!doubleReward) throw new SalesError("partner_earns");
  if ((await ownPeople(tx, actorId)).isOwnTeam(member)) throw new SalesError("own_team");
  // Somebody else has the merchant now: an approval saved there would be for them.
  if (isTheirs && !(await approveDoubleReward(tx, { actorId, merchantIds: [merchantId], reason: doubleReward.reason }))) throw new SalesError("own_team");
  return true;
}

/**
 * Gives a merchant to an employee from now on: a claim granted, or a leaver's merchant
 * reassigned. Credits already given stay where they are, and only what the admin ticked is
 * credited now. A partner's commission doesn't change. An admin gives nothing to themself or to
 * somebody in a team they manage, and takes nothing from them (ruling L-30).
 */
export async function moveMerchant(actorId: string, input: MoveMerchantInput, q: Queryable = db): Promise<Result<{ credited: CreditKind[] }>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { merchantAccountId, memberId, credit, reason, doubleReward } = parseInput(moveSchema, input);

    const member = await lockMember(tx, memberId);
    // After the team's lock: nobody gets a manager meanwhile.
    const own = await ownPeople(tx, actorId);
    if (own.isOwn(member)) throw new SalesError("own_account");
    if (own.isOwnTeam(member)) throw new SalesError("own_team");
    if (member.status === "ended") throw new SalesError("ended");

    // A merchant from before 0248, or one whose save failed: their row is made now.
    await saveAcquisition(tx, merchantAccountId);
    const [before] = await tx.select().from(merchantAcquisitions).where(eq(merchantAcquisitions.merchantAccountId, merchantAccountId)).for("update");
    if (!before) throw new SalesError("not_found");
    if (before.ownerMemberId && before.ownerMemberId !== memberId) {
      const [owner] = await tx.select().from(salesMembers).where(eq(salesMembers.id, before.ownerMemberId));
      if (owner && own.isOwn(owner)) throw new SalesError("own_account");
      if (owner && own.isOwnTeam(owner)) throw new SalesError("own_team");
    }
    const merchant = await readMerchant(tx, merchantAccountId);
    if (merchant && (await isOwnShop(tx, member, merchant))) throw new SalesError("own_shop");

    // An approval is for one employee: with another owner it has to be given again.
    const sameOwner = before.ownerMemberId === memberId;
    const approved = sameOwner && before.doubleRewardAt !== null;
    const payment = credit.paying ? await creditablePayment(tx, merchantAccountId, memberId) : null;
    // A payment the partner earned from stays a double reward, also when their year is over now.
    const earns = (await partnerEarns(tx, merchantAccountId)) || (payment !== null && (await partnerEarnedFrom(tx, payment)));
    const approvesNow = doubleReward !== undefined && earns && !approved;
    const credited: CreditKind[] = [];
    if (credit.registered) {
      const at = new Date(before.registeredAt);
      const refusal = await registrationRefusal(tx, memberId, at);
      if (refusal) throw new SalesError(refusal);
      if (earns && !approved && !approvesNow) throw new SalesError("partner_earns");
      if (!(await creditRegistration(tx, { memberId, merchantId: merchantAccountId, at, by: { actorId, reason } }))) throw new SalesError("credit_exists");
      credited.push("registered");
    }
    if (payment) {
      if (earns && !approved && !approvesNow) throw new SalesError("partner_earns");
      const start = await firstState(tx, merchantAccountId, payment.creditedAt);
      if (!(await addCredit(tx, { memberId, merchantId: merchantAccountId, kind: "paying", at: payment.creditedAt, ...start, by: { actorId, reason } }))) throw new SalesError("credit_exists");
      credited.push("paying");
    }
    if (!credited.length && sameOwner && !approvesNow) throw new SalesError("no_change");

    await tx
      .update(merchantAcquisitions)
      .set({
        ownerKind: "employee",
        ownerMemberId: memberId,
        ownerPartnerId: null,
        method: "admin",
        ...(before.conflictMemberId && !before.conflictDecidedAt && { conflictDecidedAt: sql`now()`, conflictDecidedBy: actorId, conflictDecisionReason: reason }),
        ...(approvesNow
          ? { doubleRewardBy: actorId, doubleRewardReason: doubleReward.reason, doubleRewardAt: sql`now()` }
          : !approved && { doubleRewardBy: null, doubleRewardReason: null, doubleRewardAt: null }),
        updatedAt: sql`now()`,
      })
      .where(eq(merchantAcquisitions.merchantAccountId, merchantAccountId));
    await tx.insert(merchantAcquisitionEvents).values({
      merchantAccountId,
      fromKind: before.ownerKind,
      fromPartnerId: before.ownerPartnerId,
      fromMemberId: before.ownerMemberId,
      toKind: "employee",
      toMemberId: memberId,
      credited,
      madeBy: "admin",
      actorId,
      reason,
      // After the team's lock, so moves are in the order they were made.
      createdAt: sql`clock_timestamp()`,
      // The merchant's row forgets it at the next move; the credit it explains stays.
      doubleRewardReason: approvesNow ? doubleReward.reason : null,
    });
    await writeAdminAudit(tx, {
      actorId,
      sellerId: null,
      targetType: "merchant_account",
      targetId: merchantAccountId,
      action: "sales_merchant_moved",
      before: { owner: before.ownerKind, partnerId: before.ownerPartnerId, memberId: before.ownerMemberId },
      after: { owner: "employee", memberId, credited, ...(approvesNow && { alsoRewardsPartner: true }) },
      reason,
    });
    return { credited };
  });
}
