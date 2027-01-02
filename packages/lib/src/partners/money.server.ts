/**
 * A partner's money (ROADMAP.md F-202a): the balance, withdrawals, and the
 * commissions that failed when a merchant paid. Server-only.
 *
 * The partner id comes from the session. No wallet table is touched: the money
 * is `referral_commissions` minus `referral_payouts` and what closing gave up.
 */
import { createHmac } from "node:crypto";
import {
  and,
  db,
  eq,
  gte,
  isNull,
  ne,
  notExists,
  or,
  partners,
  platformSwitches,
  referralCommissions,
  referralPayouts,
  sellers,
  sellerWalletTopUps,
  sql,
  walletTransactions,
} from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { REFERRAL_PROGRAM, availablePiastres, fromPiastres, payoutRequestSchema, toPiastres, type PayoutDestination } from "../referrals/referrals.lib";
import { paidInEarningTime, postReferralCommission } from "../referrals/referrals.server";
import { topUpCommissionBase, topUpCredit } from "../store-wallet/top-up.lib";
import { getIdentityChecks } from "../identity/identity.server";
import { isSwitchOn } from "../stores/platform-switches.server";
import { partnerPayoutSchema, partnerWithdrawBlock, type PartnerWithdrawBlock } from "./partners.lib";
import { lockPartner, pgCode } from "./partners.server";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

/** Piastres. `available` can be negative: a commission cancelled after it was withdrawn. */
export type PartnerBalance = { earned: number; paid: number; requested: number; forfeited: number; available: number };

export async function getPartnerBalance(q: Queryable, partnerId: string): Promise<PartnerBalance> {
  const [row] = await q.execute<Record<"earned" | "paid" | "requested" | "forfeited", string>>(sql`
    SELECT
      coalesce((SELECT sum(amount) FROM referral_commissions WHERE referrer_seller_id = ${partnerId} AND status = 'earned'), 0)::text AS earned,
      coalesce((SELECT sum(amount) FROM referral_payouts WHERE referrer_seller_id = ${partnerId} AND status = 'paid'), 0)::text AS paid,
      coalesce((SELECT sum(amount) FROM referral_payouts WHERE referrer_seller_id = ${partnerId} AND status = 'requested'), 0)::text AS requested,
      coalesce((SELECT forfeited FROM partners WHERE id = ${partnerId}), 0)::text AS forfeited
  `);
  const earned = toPiastres(row!.earned);
  const paid = toPiastres(row!.paid);
  const requested = toPiastres(row!.requested);
  const forfeited = toPiastres(row!.forfeited);
  return { earned, paid, requested, forfeited, available: availablePiastres({ earned, requestedOrPaid: paid + requested }) - forfeited };
}

/** What closing the account means, in piastres: `lost` is given up now, `open` is asked for and given up too if it is refused. */
export type ClosingAmounts = { lost: number; open: number };

export const closingAmounts = ({ available, requested }: PartnerBalance): ClosingAmounts => ({ lost: Math.max(0, available), open: requested });

/** Names one exact account, so the page can say which one it showed. Tells nothing about the number; null without a secret. */
export function savedAccountKey(secret: string, partnerId: string, destination: PayoutDestination): string | null {
  if (!secret) return null;
  const account = destination.method === "bank" ? [destination.bankName, destination.accountNumber] : [destination.phone];
  return createHmac("sha256", secret).update(`partner-account:${partnerId}:${JSON.stringify([destination.method, destination.holderName, ...account])}`).digest("hex");
}

/** The account of the last request, in full: for the next request only, never for a page. Null when it isn't the one `key` names. */
export async function getSavedDestination(partnerId: string, secret: string, key: string): Promise<PayoutDestination | null> {
  const [row] = await db.select({ destination: partners.payoutDestination }).from(partners).where(eq(partners.id, partnerId)).limit(1);
  const saved = payoutRequestSchema.safeParse(row?.destination).data;
  return saved && key === savedAccountKey(secret, partnerId, saved) ? saved : null;
}

export type RequestPartnerPayoutError = PartnerWithdrawBlock | "invalid_input" | "not_found";

/**
 * Asks for the whole available balance. The partner's row stays locked, so of two
 * clicks, or a click and a close, the second sees what the first did; the partial
 * unique index is the backstop. The ID is asked for only once `partners_open` is on.
 */
export async function requestPartnerPayout(
  partnerId: string,
  input: unknown,
): Promise<{ success: true; amount: string } | { success: false; error: RequestPartnerPayoutError }> {
  const parsed = partnerPayoutSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const destination: Record<string, unknown> = parsed.data;

  try {
    return await db.transaction(async (tx) => {
      const { status, sellerStatus } = await lockPartner(tx, partnerId, "update");
      if (!status) return { success: false as const, error: "not_found" as const };

      const balance = await getPartnerBalance(tx, partnerId);
      const error = partnerWithdrawBlock({
        partnerStatus: status,
        sellerStatus,
        available: balance.available,
        // A payout is never zero (referral_payouts_amount_check), so a sum above zero means there is one.
        hasOpenRequest: balance.requested > 0,
        paidBefore: balance.paid > 0,
        identityRequired: await isSwitchOn("partners_open", tx),
        identity: await getIdentityChecks(tx, partnerId, "personal"),
        holderName: parsed.data.holderName,
      });
      if (error) return { success: false as const, error };

      const amount = fromPiastres(balance.available);
      await tx.insert(referralPayouts).values({
        referrerSellerId: partnerId,
        amount,
        method: parsed.data.method,
        destination,
        // Under the lock: every commission dated before it is in this amount.
        createdAt: sql`clock_timestamp()`,
      });
      await tx.update(partners).set({ payoutDestination: destination, updatedAt: sql`now()` }).where(eq(partners.id, partnerId));
      return { success: true as const, amount };
    });
  } catch (error) {
    if (pgCode(error) === "23505") return { success: false, error: "open_request" };
    throw error;
  }
}

/** The `platform_switches` row whose `changed_at` starts the repair. 0243 writes it; it is no switch in Admin. */
const REPAIR_START_KEY = "partners_commission_repair";
const REPAIR_LIMIT = 200;

/**
 * Posts the commission of succeeded top-ups where it failed when they were
 * paid, oldest first, at most 200 a run. Only top-ups credited since 0243: older
 * ones were paid under other rules or refused on purpose. What a merchant paid
 * while their partner's account was closed never earns, also after it is reopened.
 *
 * The query leaves out all that can never earn, so it can't fill every run.
 * `postReferralCommission` checks the rules again.
 */
export async function repairMissingCommissions(q: Queryable = db): Promise<{ posted: number }> {
  // Under another program a top-up without a row isn't a mistake.
  if (REFERRAL_PROGRAM !== "percent") return { posted: 0 };
  const missing = await q
    .select({
      id: sellerWalletTopUps.id,
      sellerId: sellerWalletTopUps.sellerId,
      amount: sellerWalletTopUps.amount,
      taxAmount: sellerWalletTopUps.taxAmount,
    })
    .from(sellerWalletTopUps)
    .innerJoin(walletTransactions, eq(walletTransactions.id, sellerWalletTopUps.transactionId))
    .innerJoin(platformSwitches, eq(platformSwitches.key, REPAIR_START_KEY))
    .innerJoin(sellers, eq(sellers.id, sellerWalletTopUps.sellerId))
    .innerJoin(partners, eq(partners.id, sellers.referredBySellerId))
    .where(
      and(
        eq(sellerWalletTopUps.status, "succeeded"),
        gte(walletTransactions.createdAt, platformSwitches.changedAt),
        ne(partners.status, "closed"),
        or(isNull(partners.reopenedAt), gte(walletTransactions.createdAt, partners.reopenedAt)),
        ne(partners.id, sellers.id),
        isNull(sellers.referralExcludedAt),
        paidInEarningTime(sql`${sellerWalletTopUps.createdAt}`),
        sql`${sellerWalletTopUps.amount} > coalesce(${sellerWalletTopUps.taxAmount}, 0)`,
        // Any row, also a cancelled one: a top-up has one commission at most (unique `top_up_id`).
        notExists(q.select({ id: referralCommissions.id }).from(referralCommissions).where(eq(referralCommissions.topUpId, sellerWalletTopUps.id))),
      ),
    )
    .orderBy(walletTransactions.createdAt)
    .limit(REPAIR_LIMIT);

  let posted = 0;
  for (const topUp of missing) {
    try {
      const result = await q.transaction(async (tx) => {
        // The merchant first, for update: a payment of theirs that rang the bell may still lock the seller, to start a plan.
        await tx.select({ id: sellers.id }).from(sellers).where(eq(sellers.id, topUp.sellerId)).for("update");
        return postReferralCommission(tx, { id: topUp.id, sellerId: topUp.sellerId, amount: topUpCommissionBase(topUp), credit: topUpCredit(topUp) });
      });
      if (result.posted) posted++;
    } catch (error) {
      // The next run tries this one again; the others don't wait for it.
      logServerError("referrals", "commission repair failed", { topUpId: topUp.id }, error);
    }
  }
  return { posted };
}
