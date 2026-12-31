/**
 * Where every merchant came from, who owns them and which employee is credited (ROADMAP.md
 * F-202d, 0248). Server-only.
 *
 * - `recordAcquisition` runs in the transaction that creates the seller, in its own
 *   savepoint. It never stops the sign-up: what it needs is on the `sellers` row
 *   (`signup_origin`), and `repairAcquisitions` saves later what failed, the same.
 * - A partner is whoever `sellers.referred_by_seller_id` names. Nothing here changes that
 *   column, a commission or anything else a partner sees.
 * - Credits are counted from `sales_credits` only, never from who owns a merchant now.
 */
import {
  and, asc, db, eq, gte, isNull, merchantAcquisitionEvents, merchantAcquisitions, partners, platformSwitches, salesCredits, salesMembers, sellers, sql,
} from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { z } from "zod";
import { writeAdminAudit } from "../admin/guard.server";
import { cairoDate } from "../emails/seller-insights.lib";
import { merchantNameSql, paidInEarningYear } from "../referrals/referrals.server";
import { normalizeTallabyPayPhone } from "../tallaby-pay/payouts.lib";
import { parseInput, salesChange, SalesError, withoutValues, type Queryable, type Result, type Tx } from "./access.server";
import { closedMonths } from "./closed-months.server";
import { employedOn } from "./employment.server";
import { cairoMonth, nextMonth } from "./month.lib";
import { parseSignupOrigin, sourceOf, type AcquisitionSource, type SignupOrigin } from "./origin.lib";
import { lockMember, ownRecordTest } from "./plans.server";
import { sideSave } from "./side-save.server";

/** Its `changed_at`, written by 0248, is when this started. */
const START_KEY = "sales_origin_repair";
const REPAIR_LIMIT = 200;

export type Merchant = {
  id: string;
  name: string;
  registeredAt: Date;
  origin: SignupOrigin;
  partnerId: string | null;
  emails: string[];
  phones: string[];
};

/** Somebody with a right to a new merchant. */
export type Claim = { source: AcquisitionSource; method: "code" | "link" | "invite" | "email" | "lead" } & (
  | { kind: "partner"; partnerId: string }
  | { kind: "employee"; memberId: string }
);

type Text = string | null | undefined;
const present = (values: Text[]) => values.filter((value): value is string => Boolean(value?.trim()));
const asEmails = (...values: Text[]) => present(values).map((email) => email.trim().toLowerCase());
const asPhones = (...values: Text[]) => present(values).map(normalizeTallabyPayPhone).filter(Boolean);

async function readMerchant(q: Queryable, merchantId: string): Promise<Merchant | null> {
  const [row] = await q.execute<{
    name: string;
    at: Date | string;
    origin: unknown;
    partner_id: string | null;
    support_email: string | null;
    email: string | null;
    login_email: string | null;
    support_phone: string | null;
    phone: string | null;
  }>(sql`
    SELECT ${merchantNameSql("s")} AS name, coalesce(s.created_at, now()) AS at, s.signup_origin AS origin, s.referred_by_seller_id AS partner_id,
           s.support_email, u.email, (SELECT au.email FROM auth.users au WHERE au.id = s.id) AS login_email, s.support_phone, u.phone
      FROM sellers s LEFT JOIN users u ON u.id = s.id
     WHERE s.id = ${merchantId}`);
  if (!row) return null;
  return {
    id: merchantId,
    name: row.name,
    registeredAt: new Date(row.at),
    origin: parseSignupOrigin(row.origin),
    partnerId: row.partner_id,
    emails: asEmails(row.support_email, row.email, row.login_email),
    phones: asPhones(row.support_phone, row.phone),
  };
}

/** An employee's own second account: the same login, email or phone. It credits them nothing. */
async function isOwnShop(q: Queryable, member: { id: string; userId: string | null; email: string; phone: string | null }, merchant: Merchant): Promise<boolean> {
  if (member.userId === merchant.id) return true;
  const [login] = member.userId
    ? await q.execute<{ email: string | null; login_email: string | null; phone: string | null; shop_phone: string | null }>(sql`
        SELECT u.email, (SELECT au.email FROM auth.users au WHERE au.id = u.id) AS login_email,
               u.phone, (SELECT s.support_phone FROM sellers s WHERE s.id = u.id) AS shop_phone
          FROM users u WHERE u.id = ${member.userId}`)
    : [];
  const emails = asEmails(member.email, login?.email, login?.login_email);
  const phones = asPhones(member.phone, login?.phone, login?.shop_phone);
  return merchant.emails.some((email) => emails.includes(email)) || merchant.phones.some((phone) => phones.includes(phone));
}

/**
 * Everyone with a claim to a new merchant, the strongest first (spec, section 8): a
 * partner's code or link, a partner's invite, an employee's invite, an employee's link, a
 * lead. Invites and leads don't exist yet: their tasks add them here, in that order.
 */
export async function claimsFor(q: Queryable, merchant: Merchant): Promise<Claim[]> {
  const claims: Claim[] = [];
  if (merchant.partnerId) claims.push({ kind: "partner", partnerId: merchant.partnerId, source: "partner_link", method: "link" });
  if (merchant.origin.emp) {
    const [member] = await q
      .select({ id: salesMembers.id, userId: salesMembers.userId, email: salesMembers.email, phone: salesMembers.phone })
      .from(salesMembers)
      .where(and(eq(salesMembers.referralCode, merchant.origin.emp), employedOn(cairoDate(merchant.registeredAt))))
      .limit(1);
    if (member && !(await isOwnShop(q, member, merchant))) claims.push({ kind: "employee", memberId: member.id, source: "employee_link", method: "link" });
  }
  return claims;
}

/** The month a credit counts in: the event's own, or the next open one when that is already closed. */
async function creditMonth(tx: Tx, memberId: string, at: Date): Promise<{ month: string; note: string | null }> {
  const own = cairoMonth(at);
  const closed = await closedMonths(tx, memberId);
  let month = own;
  while (closed.has(month)) month = nextMonth(month);
  return { month, note: month === own ? null : `Belongs to ${own}, which was already closed` };
}

async function creditRegistration(
  tx: Tx,
  credit: { memberId: string; merchantId: string; at: Date; by?: { actorId: string; reason: string } },
): Promise<boolean> {
  const { month, note } = await creditMonth(tx, credit.memberId, credit.at);
  const added = await tx
    .insert(salesCredits)
    .values({
      memberId: credit.memberId,
      kind: "registered",
      merchantAccountId: credit.merchantId,
      eventAt: credit.at.toISOString(),
      month,
      // A registration needs no waiting time.
      state: "approved",
      note,
      ...(credit.by && { reason: credit.by.reason, decidedBy: credit.by.actorId, decidedAt: sql`now()` }),
    })
    .onConflictDoNothing()
    .returning({ id: salesCredits.id });
  return added.length > 0;
}

/** Saves the merchant's origin, owner and credit once. False: it was there already, or there is no such merchant. */
async function saveAcquisition(tx: Tx, merchantId: string): Promise<boolean> {
  const merchant = await readMerchant(tx, merchantId);
  if (!merchant) return false;
  const claims = await claimsFor(tx, merchant);
  const [winner] = claims;
  const lost = winner?.kind === "partner" ? claims.find((claim) => claim.kind === "employee") : undefined;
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
      inviteId: winner?.method === "invite" ? (merchant.origin.invite ?? null) : null,
      ...(lost?.kind === "employee" && { conflictMemberId: lost.memberId, conflictSource: lost.source }),
    })
    .onConflictDoNothing()
    .returning({ id: merchantAcquisitions.merchantAccountId });
  if (!added.length) return false;
  if (winner?.kind === "employee") await creditRegistration(tx, { memberId: winner.memberId, merchantId: merchant.id, at: merchant.registeredAt });
  return true;
}

/**
 * Saves where a merchant came from. Call it last in the transaction that creates the
 * seller. It waits for nobody and never throws: what fails is logged, and the daily
 * repair saves it.
 */
export async function recordAcquisition(tx: Tx, merchantId: string): Promise<void> {
  try {
    await sideSave(tx, (sp) => saveAcquisition(sp, merchantId));
  } catch (error) {
    logServerError("sales", "merchant origin not saved, the daily repair will", { merchantId }, withoutValues(error));
  }
}

/**
 * Saves the origins that failed at sign-up: same owner, same month, as it would have been
 * then. Only for merchants made since 0248 ran.
 */
export async function repairAcquisitions(limit: number = REPAIR_LIMIT): Promise<number> {
  const missing = await db
    .select({ id: sellers.id })
    .from(sellers)
    .innerJoin(platformSwitches, eq(platformSwitches.key, START_KEY))
    .leftJoin(merchantAcquisitions, eq(merchantAcquisitions.merchantAccountId, sellers.id))
    .where(and(gte(sellers.createdAt, platformSwitches.changedAt), isNull(merchantAcquisitions.merchantAccountId)))
    .orderBy(asc(sellers.createdAt))
    .limit(limit);
  let saved = 0;
  for (const { id } of missing) {
    try {
      if (await sideSave(db, (tx) => saveAcquisition(tx, id))) saved++;
    } catch (error) {
      // The next run tries this one again; the others don't wait for it.
      logServerError("sales", "merchant origin repair failed", { merchantId: id }, withoutValues(error));
    }
  }
  return saved;
}

/* --------------------------------------------------------- moving a merchant */

const reasonSchema = z.string().trim().min(3).max(500);
const moveSchema = z.strictObject({
  merchantAccountId: z.uuid(),
  memberId: z.uuid(),
  credit: z.strictObject({ registered: z.boolean(), paying: z.boolean() }),
  reason: reasonSchema,
  /** Why an employee is credited although a partner still earns from this merchant. */
  doubleReward: z.strictObject({ reason: reasonSchema }).optional(),
});
export type MoveMerchantInput = z.input<typeof moveSchema>;

/** Whether a partner still earns from what this merchant pays. */
async function partnerEarns(q: Queryable, merchantId: string): Promise<boolean> {
  const [row] = await q
    .select({ earns: sql<boolean>`${sellers.referralExcludedAt} IS NULL AND ${partners.status} <> 'closed' AND ${paidInEarningYear(sql`now()`)}` })
    .from(sellers)
    .innerJoin(partners, eq(partners.id, sellers.referredBySellerId))
    .where(eq(sellers.id, merchantId));
  return row?.earns === true;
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

/**
 * Gives a merchant to an employee from now on: a claim granted, or a leaver's merchant
 * reassigned. Credits already given stay where they are, and only what the admin ticked is
 * credited now. A partner's commission doesn't change.
 */
export async function moveMerchant(actorId: string, input: MoveMerchantInput, q: Queryable = db): Promise<Result<{ credited: "registered"[] }>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { merchantAccountId, memberId, credit, reason, doubleReward } = parseInput(moveSchema, input);
    // First payments aren't recorded yet (F-202d, the next task).
    if (credit.paying) throw new SalesError("no_payment");

    const isOwn = await ownRecordTest(tx, actorId);
    const member = await lockMember(tx, memberId);
    if (isOwn(member)) throw new SalesError("own_account");
    if (member.status === "ended") throw new SalesError("ended");

    // A merchant from before 0248, or one whose save failed: their row is made now.
    await saveAcquisition(tx, merchantAccountId);
    const [before] = await tx.select().from(merchantAcquisitions).where(eq(merchantAcquisitions.merchantAccountId, merchantAccountId)).for("update");
    if (!before) throw new SalesError("not_found");
    if (before.ownerMemberId && before.ownerMemberId !== memberId) {
      const [owner] = await tx.select().from(salesMembers).where(eq(salesMembers.id, before.ownerMemberId));
      if (owner && isOwn(owner)) throw new SalesError("own_account");
    }
    const merchant = await readMerchant(tx, merchantAccountId);
    if (merchant && (await isOwnShop(tx, member, merchant))) throw new SalesError("own_shop");

    // An approval is for one employee: with another owner it has to be given again.
    const sameOwner = before.ownerMemberId === memberId;
    const approved = sameOwner && before.doubleRewardAt !== null;
    const earns = await partnerEarns(tx, merchantAccountId);
    const approvesNow = doubleReward !== undefined && earns && !approved;
    if (credit.registered) {
      const at = new Date(before.registeredAt);
      const refusal = await registrationRefusal(tx, memberId, at);
      if (refusal) throw new SalesError(refusal);
      if (earns && !approved && !approvesNow) throw new SalesError("partner_earns");
      if (!(await creditRegistration(tx, { memberId, merchantId: merchantAccountId, at, by: { actorId, reason } }))) throw new SalesError("credit_exists");
    } else if (sameOwner && !approvesNow) {
      throw new SalesError("no_change");
    }

    const credited: "registered"[] = credit.registered ? ["registered"] : [];
    await tx
      .update(merchantAcquisitions)
      .set({
        ownerKind: "employee",
        ownerMemberId: memberId,
        ownerPartnerId: null,
        method: "admin",
        ...(before.conflictMemberId && !before.conflictDecidedAt && { conflictDecidedAt: sql`now()` }),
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
      actorId,
      reason,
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
