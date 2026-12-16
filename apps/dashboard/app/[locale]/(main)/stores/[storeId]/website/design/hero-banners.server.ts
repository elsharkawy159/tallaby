"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { applyInvalidation } from "@workspace/cache";
import { setStoreHeroBanners } from "@workspace/lib/stores/hero-banners/server";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";

/**
 * Website › Design › Store banner, "Design always wins" (owner, 2026-12-02).
 * Saves the list in `stores.settings.heroBanners` (other keys kept) and the
 * first https photo banner as `stores.banner_url`, as before, in one write
 * (`setStoreHeroBanners`, shared with the store agent's brand skill). The
 * storefront home hero shows them at once (no Publish): the cached store
 * profile is invalidated. The storeId is explicit and re-checked with
 * requireStore; the seller comes from the session only.
 */

export type HeroBannersResult = { success: true } | { success: false; error: "invalidInput" | "readOnly" | "notFound" | "rateLimited" | "generic" };

const saveLimiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

export async function saveHeroBanners(storeId: string, input: unknown): Promise<HeroBannersResult> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "website.manage", { forWrite: true });
    if (!saveLimiter.check(`store-hero-banners:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    const saved = await setStoreHeroBanners(seller.sellerId, store.id, input);
    if (!saved.success) {
      return { success: false, error: saved.error === "invalid_input" ? "invalidInput" : saved.error === "store_read_only" ? "readOnly" : "notFound" };
    }

    revalidateDashboardPath(`/stores/${store.id}/website/design`);
    await applyInvalidation(saved.data.invalidation, { from: "dashboard", mode: "action" });
    return { success: true };
  } catch (error) {
    if (isAccessError(error)) {
      return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    }
    console.error("[store-hero-banners] save failed", (error as Error)?.message);
    return { success: false, error: "generic" };
  }
}
