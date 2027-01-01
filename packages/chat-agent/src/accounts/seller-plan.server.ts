import { db, eq, sellers } from "@workspace/db";
import { effectivePlanId } from "@workspace/lib/billing";
import type { PlanId } from "@workspace/lib/plans";

/** The plan of the account that applies now. Throws when there is no such seller. */
export async function readSellerPlan(sellerId: string, now: Date, client: Pick<typeof db, "select"> = db): Promise<PlanId> {
  const [seller] = await client.select({ plan: sellers.plan, planExpiresAt: sellers.planExpiresAt, planGraceUntil: sellers.planGraceUntil }).from(sellers).where(eq(sellers.id, sellerId)).limit(1);
  if (!seller) throw new Error("store_chat: no such seller");
  return effectivePlanId(seller, now);
}
