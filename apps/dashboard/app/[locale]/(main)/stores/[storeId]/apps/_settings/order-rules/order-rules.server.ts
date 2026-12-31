"use server";

import { and, db, eq, sql, stores } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { normalizeOrderRules, type OrderRule, type OrderRulesError } from "@/lib/order-rules/order-rules.lib";
import { createRateLimiter } from "@/lib/rate-limit.lib";

const limiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

export type SaveOrderRulesError = OrderRulesError | "readOnly" | "notFound" | "rateLimited" | "generic";

/** Saves the store's rules (F-212) under their own key of `stores.settings`; other keys are kept. */
export async function saveOrderRules(
  storeId: string,
  input: unknown,
): Promise<{ success: true; rules: OrderRule[] } | { success: false; error: SaveOrderRulesError }> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "integrations.manage", { forWrite: true });
    const checked = normalizeOrderRules(input);
    if (!checked.success) return checked;
    if (!limiter.check(`order-rules:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    await db
      .update(stores)
      .set({
        settings: sql`coalesce(${stores.settings}, '{}'::jsonb) || jsonb_build_object('orderRules', ${JSON.stringify(checked.rules)}::jsonb)`,
        updatedAt: sql`now()`,
      })
      .where(and(eq(stores.id, store.id), eq(stores.sellerId, seller.sellerId)));
    revalidateDashboardPath(`/stores/${store.id}/orders`);
    return checked;
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    logServerError("integration", "order rules save failed", { storeId: String(storeId) }, error);
    return { success: false, error: "generic" };
  }
}
