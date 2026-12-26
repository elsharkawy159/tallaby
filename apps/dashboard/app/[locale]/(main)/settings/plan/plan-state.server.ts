import { db, eq, sellers } from "@workspace/db";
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
