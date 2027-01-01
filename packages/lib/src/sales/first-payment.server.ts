/**
 * Each merchant's first real payment, and the credit it makes for the employee who owned
 * the merchant then (ROADMAP.md F-202d, 0249). Server-only.
 *
 * - `recordFirstPayment` runs inside the transaction that credits a wallet, after the
 *   partner's commission, in its own savepoint with short limits. It never stops the
 *   payment and takes no lock of the wallet, the seller or the team (only of a seller whose
 *   sign-up couldn't look for a partner's invite, for `finishPartnerLook`). What fails is saved
 *   later by `repairFirstPayments`, with the same answer.
 * - Every answer goes by the moment the wallet was credited: who owned the merchant, who
 *   worked here, whether a partner earned. A row is never changed afterwards.
 */
import { db, eq, merchantAcquisitionEvents, merchantAcquisitions, salesMembers, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import type { SQL } from "drizzle-orm";
import { merchantNameSql } from "../referrals/referrals.server";
import { SUPPORT_ACCOUNT_EMAILS } from "../support/support-accounts.lib";
import { withoutValues, type Tx } from "./access.server";
import { firstState } from "./credits.server";
import { worked } from "./employment.server";
import { leadOf, markLeadFor } from "./leads/system.server";
import { addCredit, partnerEarnedFrom, readMerchant, saveMissingOrigin } from "./origin.server";
import { isOwnShop } from "./own-shop.server";
import { REPAIR_LIMIT, REPAIR_PAGE, repairMissing, sideSave } from "./side-save.server";

/** When a top-up's wallet was credited, and the smallest first payment that counted then. `t` is the top-up, `w` its wallet entry. */
const CREDITED_AT = sql`coalesce(w.created_at, t.created_at)`;
const minimumAt = (at: SQL) => sql`SELECT m.amount FROM sales_payment_minimums m WHERE m.starts_at <= ${at} ORDER BY m.starts_at DESC LIMIT 1`;

/** Whether the merchant paid less than what counted that day. Ask only for one without a first payment. */
export const paidTooLittle = (merchantId: SQL) => sql`EXISTS (
  SELECT 1 FROM seller_wallet_top_ups t LEFT JOIN wallet_transactions w ON w.id = t.transaction_id
   WHERE t.seller_id = ${merchantId} AND t.status = 'succeeded' AND t.amount < (${minimumAt(CREDITED_AT)}))`;

/** Accounts whose top-ups are Tallaby's own tries: its support account and `TOP_UP_TEST_ACCOUNTS`. */
const notMerchants = () => [
  ...SUPPORT_ACCOUNT_EMAILS,
  ...(process.env.TOP_UP_TEST_ACCOUNTS ?? "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean),
];

/**
 * The first payment of each merchant who has none saved, the same rule as 0249's (a test
 * compares them). Who paid before `first_payments_since` is an old customer: their first
 * payment that met the minimum, or their first when none did. For everybody else it is the
 * first that met it. The minimum is the one in force when that payment's wallet was
 * credited: a later change never changes who counts. Gifts and an admin's own wallet
 * entries are not top-ups.
 */
const firstPayments = (only: SQL) => sql`
  SELECT DISTINCT ON (t.seller_id)
         t.seller_id AS merchant_account_id, ${merchantNameSql("s")} AS merchant_name, t.amount,
         CASE WHEN t.metadata #>> '{plan,plan}' IN ('basic', 'pro') THEN 'subscription' ELSE 'top_up' END AS kind,
         paid.at AS credited_at, t.id AS top_up_id, paid.at >= settings.first_payments_since AS rewardable
    FROM seller_wallet_top_ups t
    JOIN sellers s ON s.id = t.seller_id
    CROSS JOIN sales_settings settings
    LEFT JOIN wallet_transactions w ON w.id = t.transaction_id
    CROSS JOIN LATERAL (SELECT ${CREDITED_AT} AS at) paid
    CROSS JOIN LATERAL (${minimumAt(sql`paid.at`)}) minimum
   WHERE t.status = 'succeeded'
     AND (paid.at < settings.first_payments_since OR t.amount >= minimum.amount)
     AND NOT EXISTS (SELECT 1 FROM merchant_first_payments f WHERE f.merchant_account_id = t.seller_id)
     AND NOT EXISTS (
       SELECT 1 FROM users u
        WHERE u.id = t.seller_id AND lower(btrim(u.email)) IN (${sql.join(notMerchants().map((email) => sql`${email}`), sql`, `)}))
     AND ${only}
   ORDER BY t.seller_id, paid.at < settings.first_payments_since DESC, t.amount >= minimum.amount DESC, paid.at, t.id`;

type Payment = { merchantAccountId: string; topUpId: string; creditedAt: string };

/** The employee who owned the merchant at that moment, and whether crediting them beside a partner was approved by then. Null: the origin isn't saved. */
export async function ownerAt(tx: Tx, { merchantAccountId, at }: { merchantAccountId: string; at: string }): Promise<{ memberId: string | null; approved: boolean } | null> {
  const [row] = await tx.execute<{ member_id: string | null; approved: boolean }>(sql`
    WITH moves AS (SELECT * FROM ${merchantAcquisitionEvents} WHERE merchant_account_id = ${merchantAccountId}),
         owner AS (
           SELECT CASE WHEN later.id IS NULL THEN a.owner_member_id ELSE later.from_member_id END AS member_id
             FROM ${merchantAcquisitions} a
             LEFT JOIN LATERAL (SELECT id, from_member_id FROM moves WHERE created_at > ${at}::timestamptz ORDER BY created_at LIMIT 1) later ON true
            WHERE a.merchant_account_id = ${merchantAccountId})
    SELECT owner.member_id, EXISTS (
             SELECT 1 FROM moves yes
              WHERE yes.to_member_id = owner.member_id AND yes.double_reward_reason IS NOT NULL AND yes.created_at <= ${at}::timestamptz
                -- An approval is for one employee: it ends when somebody else gets the merchant.
                AND NOT EXISTS (SELECT 1 FROM moves away
                                 WHERE away.to_member_id IS DISTINCT FROM owner.member_id
                                   AND away.created_at > yes.created_at AND away.created_at <= ${at}::timestamptz)) AS approved
      FROM owner`);
  return row ? { memberId: row.member_id, approved: row.approved } : null;
}

/** Whether the merchant is this employee's own, or one of the two is gone: no credit then. */
export async function notCreditable(tx: Tx, memberId: string, merchantId: string): Promise<boolean> {
  const [member] = await tx
    .select({ userId: salesMembers.userId, email: salesMembers.email, phone: salesMembers.phone })
    .from(salesMembers)
    .where(eq(salesMembers.id, memberId));
  const merchant = await readMerchant(tx, merchantId);
  return !member || !merchant || isOwnShop(tx, member, merchant);
}

/**
 * Credits the employee who owned the merchant when they paid. With `only`, long after it:
 * just that employee, whose working days changed, and the credit starts as the waiting
 * time says today. False: there is nobody to credit.
 */
export async function creditOwner(tx: Tx, payment: Payment, only?: { memberId: string; by: { actorId: string; reason: string } }): Promise<boolean> {
  const moment = { merchantAccountId: payment.merchantAccountId, at: payment.creditedAt };
  let owner = await ownerAt(tx, moment);
  // The sign-up couldn't save the origin: without it the owner would lose this credit. If it
  // can't be saved now either, this throws and the payment waits for the repair too.
  if (!owner) {
    await saveMissingOrigin(tx, payment.merchantAccountId);
    owner = await ownerAt(tx, moment);
  }
  if (!owner?.memberId || (only && owner.memberId !== only.memberId)) return false;
  const { memberId } = owner;
  if (!(await worked(tx, memberId, new Date(payment.creditedAt)))) return false;
  if (!owner.approved && (await partnerEarnedFrom(tx, payment))) return false;
  if (await notCreditable(tx, memberId, payment.merchantAccountId)) return false;
  const start = only ? await firstState(tx, payment.merchantAccountId, payment.creditedAt) : { state: "pending" as const };
  return addCredit(tx, { memberId, merchantId: payment.merchantAccountId, kind: "paying", at: payment.creditedAt, ...start, by: only?.by });
}

/** Saves the merchant's first payment and its credit once, both or neither. Null: there is nothing to save. */
async function saveFirstPayment(tx: Tx, merchantId: string): Promise<{ hasLead: boolean } | null> {
  const [row] = await tx.execute<{ top_up_id: string; credited_at: string; rewardable: boolean; has_lead: boolean }>(sql`
    INSERT INTO merchant_first_payments (merchant_account_id, merchant_name, amount, kind, credited_at, top_up_id, rewardable)
    ${firstPayments(sql`t.seller_id = ${merchantId}`)}
    ON CONFLICT DO NOTHING
    RETURNING top_up_id, credited_at::text AS credited_at, rewardable, ${leadOf(merchantId)} IS NOT NULL AS has_lead`);
  if (!row) return null;
  if (row.rewardable) await creditOwner(tx, { merchantAccountId: merchantId, topUpId: row.top_up_id, creditedAt: row.credited_at });
  return { hasLead: row.has_lead };
}

/**
 * Saves a merchant's first payment. Call it in the transaction that credited the wallet,
 * after the commission. It never throws: what fails is logged, and the daily repair saves it.
 */
export async function recordFirstPayment(tx: Tx, merchantId: string): Promise<void> {
  try {
    const saved = await sideSave(tx, (sp) => saveFirstPayment(sp, merchantId));
    // Looked for again: the payment may have saved the origin only now, and with it the lead that won.
    if (saved?.hasLead) await markLeadFor(tx, merchantId, "paid");
  } catch (error) {
    logServerError("sales", "first payment not saved, the daily repair will", { merchantId }, withoutValues(error));
  }
}

/** Saves the first payments that failed when they were paid, oldest first: same owner, same month, as they would have been then. */
export async function repairFirstPayments(limit: number = REPAIR_LIMIT, page: number = REPAIR_PAGE): Promise<number> {
  return repairMissing(
    { limit, page },
    (skip, count) => {
      const only = skip.length ? sql`t.seller_id NOT IN (${sql.join(skip.map((id) => sql`${id}`), sql`, `)})` : sql`true`;
      return db.execute<{ id: string }>(sql`SELECT merchant_account_id AS id FROM (${firstPayments(only)}) missed ORDER BY credited_at LIMIT ${count}`);
    },
    async (id) => (await sideSave(db, (tx) => saveFirstPayment(tx, id))) !== null,
    (id, error) => logServerError("sales", "first payment repair failed", { merchantId: id }, withoutValues(error)),
  );
}
