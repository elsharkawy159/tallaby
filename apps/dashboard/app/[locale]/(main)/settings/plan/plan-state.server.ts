import { db, eq, sellerWallet, sellers } from "@workspace/db";
import type { PlanSellerState } from "./plan.lib";

const FREE_PLAN_STATE: PlanSellerState = {
  plan: "free",
  planInterval: "monthly",
  planExpiresAt: null,
  planGraceUntil: null,
  planCancelAtPeriodEnd: false,
  planAdminGranted: false,
  planNext: null,
  planNextInterval: null,
};

/** The seller's plan columns, for the plan cards (Plan & usage, /wallet). Read fresh, never cached (rule 8). */
export async function loadPlanState(sellerId: string): Promise<PlanSellerState> {
  const [row] = await db
    .select({
      plan: sellers.plan,
      planInterval: sellers.planInterval,
      planExpiresAt: sellers.planExpiresAt,
      planGraceUntil: sellers.planGraceUntil,
      planCancelAtPeriodEnd: sellers.planCancelAtPeriodEnd,
      planAdminGranted: sellers.planAdminGranted,
      planNext: sellers.planNext,
      planNextInterval: sellers.planNextInterval,
    })
    .from(sellers)
    .where(eq(sellers.id, sellerId));
  return row ?? FREE_PLAN_STATE;
}

/**
 * How far below zero a plan charge may take the wallet, in piastres: the
 * wallet's `negative_limit`, NULL (or no wallet row yet) = 0, the rule
 * `postStoreWalletEntry` enforces with `enforceNegativeLimit` (D21). Display
 * only; the charge itself is checked again in the database.
 */
export async function loadOverdraftPiastres(sellerId: string): Promise<number> {
  const [row] = await db.select({ limit: sellerWallet.negativeLimit }).from(sellerWallet).where(eq(sellerWallet.sellerId, sellerId));
  const limit = row?.limit == null ? 0 : Number(row.limit);
  return Number.isFinite(limit) && limit > 0 ? Math.round(limit * 100) : 0;
}
