"use server";

import { db, eq, sellers } from "@workspace/db";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { billingDetailsSchema } from "./billing.dto";

export type SaveBillingDetailsResult = { success: true } | { success: false; error: "invalid" | "unauthorized" | "generic" };

/** Billing › Details: the session seller's own row only. */
export async function saveBillingDetailsAction(input: unknown): Promise<SaveBillingDetailsResult> {
  const parsed = billingDetailsSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid" };
  try {
    const { sellerId } = await requireSeller({ forWrite: true });
    const empty = Object.values(parsed.data).every((value) => value === "");
    await db
      .update(sellers)
      .set({ billingDetails: empty ? null : parsed.data })
      .where(eq(sellers.id, sellerId));
    revalidateDashboardPath("/settings/billing");
    return { success: true };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "unauthorized" };
    console.error("[billing] details not saved", error);
    return { success: false, error: "generic" };
  }
}
