"use server";

import { applyInvalidation, invalidateStorefront } from "@workspace/cache";
import { setStoreShopFilters } from "@workspace/lib/stores/server";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { shopFiltersInputSchema, type ShopFiltersSaveResult } from "./shop-filters.dto";

const saveLimiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

/**
 * Store settings › General › Products page filters (ROADMAP.md F-154e). storeId
 * is explicit and re-checked on the server; the value is validated here and
 * saved in `stores.settings.shopFilters` ("auto" removes it). The cached
 * storefront profile holds `stores.settings`, so it is purged.
 */
export async function saveStoreShopFilters(storeId: string, input: unknown): Promise<ShopFiltersSaveResult> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "store.settings", { forWrite: true });
    if (!saveLimiter.check(`store-shop-filters:${seller.sellerId}`)) return { success: false, error: "generic" };

    const parsed = shopFiltersInputSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "invalidInput" };

    const result = await setStoreShopFilters(seller.sellerId, seller.userId, store.id, parsed.data);
    if (!result.success) {
      return { success: false, error: result.error === "store_read_only" ? "readOnly" : result.error === "not_found" ? "notFound" : "invalidInput" };
    }

    await applyInvalidation(invalidateStorefront([store.subdomain]), { from: "dashboard", mode: "action" });
    return { success: true, value: result.data };
  } catch (error) {
    if (isAccessError(error)) {
      return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    }
    console.error("[store-shop-filters] save failed", (error as Error)?.message);
    return { success: false, error: "generic" };
  }
}
