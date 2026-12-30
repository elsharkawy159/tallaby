import { db, eq, sellers } from "@workspace/db";
import type { PlanFeatures } from "../plans";
import { planAllows } from "./billing.lib";

type Queryable = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * `planAllows` for the account that owns the store, read now and never cached
 * (ROADMAP.md F-204). `createdAt`: see `planAllows`.
 */
export async function sellerPlanAllows(
  q: Queryable,
  sellerId: string,
  feature: keyof PlanFeatures,
  createdAt?: string | Date | null,
): Promise<boolean> {
  const [seller] = await q
    .select({ plan: sellers.plan, planExpiresAt: sellers.planExpiresAt, planGraceUntil: sellers.planGraceUntil })
    .from(sellers)
    .where(eq(sellers.id, sellerId))
    .limit(1);
  return planAllows(seller, feature, { createdAt });
}
