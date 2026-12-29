"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { applyInvalidation, invalidateStorefront } from "@workspace/cache";
import { and, db, eq, sql, stores } from "@workspace/db";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { parseStoreCheckoutSettingsInput, type StoreCheckoutSettings } from "./checkout-settings.dto";

/**
 * Store settings › Checkout (ROADMAP.md F-25). storeId is explicit and
 * re-checked with requireStore; the input is validated and cleaned on the
 * server. The cart preference and the "Buy now" button are part of the cached
 * storefront profile.
 */

const saveLimiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

export type StoreCheckoutSettingsResult =
  | { success: true; settings: StoreCheckoutSettings }
  | { success: false; error: "readOnly" | "notFound" | "rateLimited" | "invalid" | "generic" };

export async function saveStoreCheckoutSettings(storeId: string, input: unknown): Promise<StoreCheckoutSettingsResult> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "store.settings", { forWrite: true });
    if (!saveLimiter.check(`store-checkout-settings:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    const parsed = parseStoreCheckoutSettingsInput(input);
    if (!parsed.ok) return { success: false, error: parsed.error };
    const settings = parsed.value;

    await db
      .update(stores)
      .set({
        settings: sql`coalesce(${stores.settings}, '{}'::jsonb) || ${JSON.stringify(settings)}::jsonb`,
        updatedAt: sql`now()`,
      })
      .where(and(eq(stores.id, store.id), eq(stores.sellerId, seller.sellerId)));

    await applyInvalidation(invalidateStorefront([store.subdomain]), { from: "dashboard", mode: "action" });
    revalidateDashboardPath(`/stores/${store.id}/settings/checkout`);
    return { success: true, settings };
  } catch (error) {
    if (isAccessError(error)) {
      return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    }
    console.error("[store-checkout-settings] save failed", (error as Error)?.message);
    return { success: false, error: "generic" };
  }
}
