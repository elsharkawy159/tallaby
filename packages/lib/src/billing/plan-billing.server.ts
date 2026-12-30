import { and, db, eq, inArray, lte, sellerNotifications, sellers, sellerWallet } from "@workspace/db";
import {
  DuplicateStoreWalletEntryError,
  postStoreWalletEntry,
  STORE_WALLET_REFERENCE_TYPES,
  StoreWalletLimitError,
  StoreWalletNotActiveError,
} from "@workspace/db/wallet";
import { PLAN_NAMES, type PlanId } from "../plans";
import { minorToAmount } from "./billing.lib";
import { getBillingState } from "./billing.server";
import { planCheckoutPiastres, type PaidPlanId, type PlanInterval } from "./plan-prices.lib";
import {
  decideRenewal,
  decideRenewalFailure,
  decideRenewNow,
  decideSchedule,
  decideStart,
  resolvePlanInterval,
  type PeriodCharge,
  type PlanSnapshot,
} from "./plan-transition.lib";

/**
 * Basic and Pro, paid in EGP piastres from the store wallet (ROADMAP.md F-55d; Basic plan
 * design, "Plan change charging"). Every charge claims
 * `plan:<seller>:<period start>`, so a retried renewal can't charge a period
 * twice. The decisions live in `plan-transition.lib.ts`; this file applies them
 * under the seller row lock. Server-only; the seller id comes from the session.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type PlanActionResult =
  | { success: true }
  | {
      success: false;
      error: "not_live" | "insufficient_balance" | "already_on_plan" | "not_upgrade" | "not_downgrade" | "not_paid" | "not_found" | "renewed_ahead" | "period_changed";
    };

const PLAN_LABEL: Record<PaidPlanId, string> = { basic: `Tallaby ${PLAN_NAMES.basic}`, pro: `Tallaby ${PLAN_NAMES.pro}` };

const snapshotColumns = {
  plan: sellers.plan,
  planInterval: sellers.planInterval,
  planExpiresAt: sellers.planExpiresAt,
  planGraceUntil: sellers.planGraceUntil,
  planCancelAtPeriodEnd: sellers.planCancelAtPeriodEnd,
  planAdminGranted: sellers.planAdminGranted,
  planNext: sellers.planNext,
  planNextInterval: sellers.planNextInterval,
};

async function lockSeller(tx: Tx, sellerId: string): Promise<PlanSnapshot | undefined> {
  const [seller] = await tx.select(snapshotColumns).from(sellers).where(eq(sellers.id, sellerId)).for("update");
  return seller;
}

async function chargePeriod(
  tx: Tx,
  sellerId: string,
  charge: { plan: PaidPlanId; interval: PlanInterval; chargePiastres: number; periodStart: Date },
  actorId: string | null,
  enforceNegativeLimit = true,
) {
  await postStoreWalletEntry(tx, {
    sellerId,
    type: "service_charge",
    amount: `-${minorToAmount(charge.chargePiastres)}`,
    currency: "EGP",
    referenceType: STORE_WALLET_REFERENCE_TYPES.plan,
    referenceId: `${sellerId}:${charge.periodStart.toISOString()}`,
    description: PLAN_LABEL[charge.plan],
    metadata: { plan: charge.plan, interval: charge.interval, periodStart: charge.periodStart.toISOString() },
    createdBy: actorId,
    enforceNegativeLimit,
  });
}

/** The columns of a seller back on Free. */
const FREE_STATE = {
  plan: "free",
  planInterval: "monthly",
  planExpiresAt: null,
  planCancelAtPeriodEnd: false,
  planGraceUntil: null,
  planAdminGranted: false,
  planNext: null,
  planNextInterval: null,
} as const;

/**
 * Buy a paid plan or move up (Basic to Pro): charged the full price now, a new
 * period starts now, no credit for the old one. The same plan for a longer
 * period follows the time already paid. An Admin grant
 * ends when the seller pays. Moving down goes through `scheduleDowngrade`;
 * asking for the current plan after scheduling a change only clears it.
 */
export async function startPaidPlan(
  sellerId: string,
  actorId: string,
  plan: PaidPlanId,
  interval: PlanInterval,
): Promise<PlanActionResult> {
  if (!(await getBillingState()).billingLive) return { success: false, error: "not_live" };
  try {
    return await db.transaction(async (tx) => {
      const seller = await lockSeller(tx, sellerId);
      if (!seller) return { success: false, error: "not_found" } as const;
      const decision = decideStart(seller, plan, interval, new Date());
      if (!decision.ok) return { success: false, error: decision.error } as const;
      if (decision.kind === "clear_schedule") {
        await tx
          .update(sellers)
          .set({ planNext: null, planNextInterval: null, planCancelAtPeriodEnd: false })
          .where(eq(sellers.id, sellerId));
        return { success: true } as const;
      }

      await chargePeriod(tx, sellerId, decision, actorId);
      await setPaidPlan(tx, sellerId, decision);
      return { success: true } as const;
    });
  } catch (error) {
    if (error instanceof StoreWalletLimitError) return { success: false, error: "insufficient_balance" };
    throw error;
  }
}

/**
 * "Renew now" (F-195): one more period of the current plan from the wallet,
 * added after the current end. `expectedEnd` is the end date the seller saw
 * when they agreed: if it has moved since (a second tap, another tab, the
 * renewal job), nothing is charged.
 */
export async function renewPlanNow(
  sellerId: string,
  actorId: string,
  interval: PlanInterval,
  expectedEnd: Date,
): Promise<PlanActionResult> {
  if (!(await getBillingState()).billingLive) return { success: false, error: "not_live" };
  try {
    return await db.transaction(async (tx) => {
      const seller = await lockSeller(tx, sellerId);
      if (!seller) return { success: false, error: "not_found" } as const;
      const decision = decideRenewNow(seller, interval, new Date());
      if (!decision.ok) return { success: false, error: decision.error } as const;
      if (decision.periodStart.getTime() !== expectedEnd.getTime()) return { success: false, error: "period_changed" } as const;
      await chargePeriod(tx, sellerId, decision, actorId);
      await setPaidPlan(tx, sellerId, decision);
      return { success: true } as const;
    });
  } catch (error) {
    if (error instanceof StoreWalletLimitError) return { success: false, error: "insufficient_balance" };
    throw error;
  }
}

/** The new paid period, once it is charged. A period added after the current one keeps the plan's start date. */
async function setPaidPlan(tx: Tx, sellerId: string, period: PeriodCharge) {
  await tx
    .update(sellers)
    .set({
      plan: period.plan,
      planInterval: period.interval,
      ...(period.extends ? {} : { planStartedAt: period.periodStart.toISOString() }),
      planExpiresAt: period.expiresAt.toISOString(),
      planCancelAtPeriodEnd: false,
      planGraceUntil: null,
      planAdminGranted: false,
      planNext: null,
      planNextInterval: null,
    })
    .where(eq(sellers.id, sellerId));
}

/**
 * Starts the plan a gateway payment was made for (ROADMAP.md F-161), inside the
 * transaction that has just credited that payment to the wallet. The plan is
 * decided again now: when it can't start any more (already bought in another
 * tab), nothing is charged and the money stays in the wallet.
 *
 * A payment that covers the price always starts the plan, even when order fees
 * took the wallet a little below zero while the seller was paying. A payment
 * smaller than today's price follows the normal wallet limit.
 */
export async function startPlanFromPayment(
  tx: Tx,
  input: { sellerId: string; actorId: string | null; plan: PaidPlanId; interval: PlanInterval; paidPiastres: number },
): Promise<PlanActionResult> {
  const seller = await lockSeller(tx, input.sellerId);
  if (!seller) return { success: false, error: "not_found" };
  const decision = decideStart(seller, input.plan, input.interval, new Date());
  if (!decision.ok) return { success: false, error: decision.error };
  if (decision.kind !== "charge") return { success: false, error: "already_on_plan" };
  try {
    await chargePeriod(tx, input.sellerId, decision, input.actorId, input.paidPiastres < decision.chargePiastres);
  } catch (error) {
    if (error instanceof StoreWalletLimitError) return { success: false, error: "insufficient_balance" };
    throw error;
  }
  await setPaidPlan(tx, input.sellerId, decision);
  return { success: true };
}

export type PlanCheckoutQuote =
  | { success: true; amountPiastres: number }
  | { success: false; error: "not_live" | "not_found" | "wallet_inactive" | "already_on_plan" | "not_upgrade" | "renewed_ahead" };

/**
 * What the gateway asks for a plan (owner, 2026-12-26): its full price, plus what
 * the wallet is below zero. A balance above zero stays in the wallet.
 */
export async function quotePlanCheckout(sellerId: string, plan: PaidPlanId, interval: PlanInterval): Promise<PlanCheckoutQuote> {
  if (!(await getBillingState()).billingLive) return { success: false, error: "not_live" };
  const [row] = await db
    .select({ ...snapshotColumns, balance: sellerWallet.balance, walletStatus: sellerWallet.status })
    .from(sellers)
    .leftJoin(sellerWallet, eq(sellerWallet.sellerId, sellers.id))
    .where(eq(sellers.id, sellerId));
  if (!row) return { success: false, error: "not_found" };
  if (row.walletStatus && row.walletStatus !== "active") return { success: false, error: "wallet_inactive" };
  const decision = decideStart(row, plan, interval, new Date());
  if (!decision.ok) return { success: false, error: decision.error };
  if (decision.kind !== "charge") return { success: false, error: "already_on_plan" };
  return { success: true, amountPiastres: planCheckoutPiastres(decision.chargePiastres, Math.round(Number(row.balance ?? 0) * 100)) };
}

/**
 * The plan that takes over when the paid period ends, no refund: a cheaper plan,
 * another interval, or Free (`{ plan: "free" }` = cancel). `null` undoes it.
 */
export async function scheduleDowngrade(
  sellerId: string,
  next: { plan: PlanId; interval?: PlanInterval } | null,
): Promise<PlanActionResult> {
  return db.transaction(async (tx) => {
    const seller = await lockSeller(tx, sellerId);
    if (!seller) return { success: false, error: "not_found" } as const;
    const decision = decideSchedule(seller, next, new Date());
    if (!decision.ok) return { success: false, error: decision.error } as const;
    await tx
      .update(sellers)
      .set({
        planNext: decision.planNext,
        planNextInterval: decision.planNextInterval,
        planCancelAtPeriodEnd: decision.planCancelAtPeriodEnd,
      })
      .where(eq(sellers.id, sellerId));
    return { success: true } as const;
  });
}

/** Admin grant: Pro free until a date (null = open-ended), never charged, not counted as income. */
export async function grantProPlan(sellerId: string, until: Date | null): Promise<void> {
  await db
    .update(sellers)
    .set({
      plan: "pro",
      planInterval: "monthly",
      planStartedAt: new Date().toISOString(),
      planExpiresAt: until ? until.toISOString() : null,
      planCancelAtPeriodEnd: false,
      planGraceUntil: null,
      planAdminGranted: true,
      planNext: null,
      planNextInterval: null,
    })
    .where(eq(sellers.id, sellerId));
}

/** Admin: back to Free right away, with no refund. */
export async function endProPlan(sellerId: string): Promise<void> {
  await db.update(sellers).set(FREE_STATE).where(eq(sellers.id, sellerId));
}

type PlanNotification = "plan_renewed" | "plan_renewal_failed" | "plan_ended";

async function notify(
  tx: Tx,
  sellerId: string,
  type: PlanNotification,
  key: string,
  data: { plan: string; interval: PlanInterval },
) {
  await tx
    .insert(sellerNotifications)
    .values({ sellerId, type, data, dedupeKey: `${type}:${sellerId}:${key}` })
    .onConflictDoNothing();
}

export type RenewalOutcome = "renewed" | "grace" | "ended" | "skipped";

/**
 * The wallet couldn't pay a renewal: too little balance, or a frozen or closed
 * wallet. Both take the same path (grace, then Free), so a frozen wallet never
 * fails the job every day while the paid plan stays on.
 */
export function isUnpaidRenewalError(error: unknown): boolean {
  return error instanceof StoreWalletLimitError || error instanceof StoreWalletNotActiveError;
}

/**
 * One seller's renewal. Locks the row, so a second run of the job finds nothing
 * to do; the charge claim stops a replay that slips past the dates.
 */
export async function renewOnePlan(sellerId: string, now: Date = new Date()): Promise<RenewalOutcome> {
  return db.transaction(async (tx) => {
    const seller = await lockSeller(tx, sellerId);
    if (!seller) return "skipped";
    const decision = decideRenewal(seller, now);
    if (decision.kind === "skip") return "skipped";
    // Safe: decideRenewal skips a row with no end date.
    const periodKey = seller.planExpiresAt!;
    const current = { plan: seller.plan ?? "free", interval: resolvePlanInterval(seller.planInterval) };

    const toFree = async () => {
      await tx.update(sellers).set(FREE_STATE).where(eq(sellers.id, sellerId));
      await notify(tx, sellerId, "plan_ended", periodKey, current);
      return "ended" as const;
    };

    if (decision.kind === "end") return toFree();

    try {
      await tx.transaction((sp) => chargePeriod(sp as unknown as Tx, sellerId, decision, null));
    } catch (error) {
      if (error instanceof DuplicateStoreWalletEntryError) {
        // Already charged for this period: only the dates were left behind.
      } else if (isUnpaidRenewalError(error)) {
        const failure = decideRenewalFailure(seller, now);
        if (failure.kind === "end") return toFree();
        if (failure.kind === "start_grace") {
          await tx.update(sellers).set({ planGraceUntil: failure.graceUntil.toISOString() }).where(eq(sellers.id, sellerId));
          await notify(tx, sellerId, "plan_renewal_failed", periodKey, current);
        }
        return "grace";
      } else {
        throw error;
      }
    }

    await tx
      .update(sellers)
      .set({
        plan: decision.plan,
        planInterval: decision.interval,
        planExpiresAt: decision.expiresAt.toISOString(),
        planGraceUntil: null,
        planNext: null,
        planNextInterval: null,
      })
      .where(eq(sellers.id, sellerId));
    await notify(tx, sellerId, "plan_renewed", periodKey, { plan: decision.plan, interval: decision.interval });
    return "renewed";
  });
}

/** The daily job. One seller's failure never stops the others. */
export async function renewDuePlans(now: Date = new Date()): Promise<Record<RenewalOutcome | "failed", number>> {
  const counts = { renewed: 0, grace: 0, ended: 0, skipped: 0, failed: 0 };
  if (!(await getBillingState()).billingLive) return counts;
  const due = await db
    .select({ id: sellers.id })
    .from(sellers)
    .where(and(inArray(sellers.plan, ["basic", "pro"]), lte(sellers.planExpiresAt, now.toISOString())));
  for (const { id } of due) {
    try {
      counts[await renewOnePlan(id, now)] += 1;
    } catch (error) {
      counts.failed += 1;
      console.error("[plans] renewal failed", id, error instanceof Error ? error.message : error);
    }
  }
  return counts;
}
