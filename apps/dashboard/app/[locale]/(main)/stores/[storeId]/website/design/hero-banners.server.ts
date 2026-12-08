"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { applyInvalidation, invalidateStorefront } from "@workspace/cache";
import { and, db, eq, sql, stores } from "@workspace/db";
import { storeHeroBannersSchema } from "@workspace/lib/stores/hero-banners";
import { isHeroBannerVideo } from "@workspace/store-sections/hero-banners";
import { isAccessError, requireStore } from "@/lib/auth/require-seller.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";

/**
 * Website › Design › Store banner, "Design always wins" (owner, 2026-12-02).
 * Saves the list in `stores.settings.heroBanners` (other keys kept) and the
 * first https photo banner as `stores.banner_url`, as before, in one write. The
 * storefront home hero shows them at once (no Publish): the cached store
 * profile is invalidated. The storeId is explicit and re-checked with
 * requireStore; the seller comes from the session only.
 */

export type HeroBannersResult = { success: true } | { success: false; error: "invalidInput" | "readOnly" | "notFound" | "rateLimited" | "generic" };

const saveLimiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

export async function saveHeroBanners(storeId: string, input: unknown): Promise<HeroBannersResult> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite: true });
    if (!saveLimiter.check(`store-hero-banners:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    const parsed = storeHeroBannersSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "invalidInput" };
    const banners = parsed.data;
    // `banner_url` is an image everywhere it shows (marketplace, fallback hero): never a video banner.
    const first = banners.find((banner) => !isHeroBannerVideo(banner));

    await db
      .update(stores)
      .set({
        settings: sql`coalesce(${stores.settings}, '{}'::jsonb) || jsonb_build_object('heroBanners', ${JSON.stringify(banners)}::jsonb)`,
        // The first banner is also the store's banner (marketplace and fallback hero), https only as before.
        ...(first?.startsWith("https://") && { bannerUrl: first }),
        updatedAt: sql`now()`,
      })
      .where(and(eq(stores.id, store.id), eq(stores.sellerId, seller.sellerId), eq(stores.status, "active")));

    revalidateDashboardPath(`/stores/${store.id}/website/design`);
    await applyInvalidation(invalidateStorefront([store.subdomain]), { from: "dashboard", mode: "action" });
    return { success: true };
  } catch (error) {
    if (isAccessError(error)) {
      return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    }
    console.error("[store-hero-banners] save failed", (error as Error)?.message);
    return { success: false, error: "generic" };
  }
}
