"use server";

import { applyInvalidation, invalidateStorefront } from "@workspace/cache";
import { setStoreShowSku } from "@workspace/lib/stores/server";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import type { ShopFiltersErrorKey } from "./shop-filters.dto";

const saveLimiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

/**
 * Store settings › General › Product code (ROADMAP.md F-173). storeId is
 * explicit and re-checked on the server. The cached storefront profile holds
 * `stores.settings`, so it is purged.
 */
export async function saveStoreShowSku(storeId: string, input: unknown): Promise<{ success: true; value: boolean } | { success: false; error: ShopFiltersErrorKey }> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "store.settings", { forWrite: true });
    if (!saveLimiter.check(`store-show-sku:${seller.sellerId}`)) return { success: false, error: "generic" };
    if (typeof input !== "boolean") return { success: false, error: "invalidInput" };

    const result = await setStoreShowSku(seller.sellerId, seller.userId, store.id, input);
    if (!result.success) {
      return { success: false, error: result.error === "store_read_only" ? "readOnly" : result.error === "not_found" ? "notFound" : "invalidInput" };
    }

    await applyInvalidation(invalidateStorefront([store.subdomain]), { from: "dashboard", mode: "action" });
    return { success: true, value: result.data };
  } catch (error) {
    if (isAccessError(error)) {
      return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    }
    console.error("[store-show-sku] save failed", (error as Error)?.message);
    return { success: false, error: "generic" };
  }
}
