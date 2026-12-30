"use server";

import { applyInvalidation, invalidateThemeReviews } from "@workspace/cache";
import { getThemeReviewState, saveThemeReview, type ThemeReviewState } from "@workspace/lib/theme-reviews/server";
import type { ThemeReviewInput } from "@workspace/lib/theme-reviews";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";

/**
 * Themes › "Rate this theme" on the store's current theme (ROADMAP.md F-122f,
 * 0240). The store is re-checked against the session; whether it published the
 * theme is read from the database.
 */

type Result<T> = { success: true; data: T } | { success: false; error: "invalid" | "notAllowed" | "themeChanged" | "rateLimited" | "readOnly" | "notFound" | "generic" };

const limiter = createRateLimiter({ limit: 10, windowMs: 10 * 60_000 });

const ERRORS = { invalid_input: "invalid", not_allowed: "notAllowed", theme_changed: "themeChanged" } as const;

function failed(error: unknown, action: string): Result<never> {
  if (isAccessError(error)) return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
  console.error(`[theme-review] ${action} failed`, (error as Error)?.message);
  return { success: false, error: "generic" };
}

/** Read-only: the review this store can write or edit now, if any. */
export async function loadThemeReview(storeId: string): Promise<Result<ThemeReviewState>> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "website.manage");
    return { success: true, data: await getThemeReviewState(seller.sellerId, store.id) };
  } catch (error) {
    return failed(error, "load");
  }
}

export async function submitThemeReview(storeId: string, input: ThemeReviewInput): Promise<Result<null>> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "website.manage", { forWrite: true });
    if (!limiter.check(`theme-review:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    const result = await saveThemeReview(seller.sellerId, store.id, input);
    if (!result.success) return { success: false, error: ERRORS[result.error] };
    // The old text was on themes.tallaby.com: take it off now, not when the cache ends.
    if (result.wasPublic) await applyInvalidation(invalidateThemeReviews(), { from: "dashboard", mode: "action" });
    return { success: true, data: null };
  } catch (error) {
    return failed(error, "submit");
  }
}
