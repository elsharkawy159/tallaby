"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { applyInvalidation, invalidateStorefront } from "@workspace/cache";
import { updateStoreGoogleSiteVerification } from "@workspace/lib/stores/server";
import { loadOrderLock } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { appsAccessError, appsSaveLimiter } from "./apps-action.lib";
import type { StoreAppsResult } from "./apps.dto";

/**
 * Store › Apps › Google Search Console (moved from Website › SEO, 2026-11-27):
 * the token of Google's `<meta name="google-site-verification">` tag, kept in
 * `stores.seo.googleSiteVerification` as before. The storeId is explicit and
 * ownership is re-checked; only the token is stored (validated again in the
 * lib), and the storefront renders the tag itself through Next metadata.
 * Adding a code needs an activated seller (one top-up, owner 2026-12-03);
 * removing one is always allowed.
 */
export async function saveSearchConsoleVerification(
  storeId: string,
  token: string,
): Promise<StoreAppsResult<{ token: string | null }>> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "integrations.manage", { forWrite: true });
    if (!appsSaveLimiter.check(`apps:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    const code = String(token ?? "").trim();
    if (code && !(await loadOrderLock(seller.sellerId)).activated) return { success: false, error: "topUpRequired" };
    const result = await updateStoreGoogleSiteVerification(seller.sellerId, store.id, code);
    if (!result.success) {
      const map = { invalid_input: "invalidId", store_read_only: "readOnly", not_found: "notFound" } as const;
      return { success: false, error: map[result.error] };
    }
    // The storefront layout reads stores.seo from the store profile cache.
    await applyInvalidation(invalidateStorefront([store.subdomain]), { from: "dashboard", mode: "action" });
    revalidateDashboardPath(`/stores/${store.id}/apps/google-search-console/settings`);
    revalidateDashboardPath(`/stores/${store.id}/settings/tracking`);
    return { success: true, data: result.data };
  } catch (error) {
    const denied = appsAccessError(error);
    if (denied) return denied;
    console.error("[store-apps] search console verification save failed", (error as Error)?.name);
    return { success: false, error: "generic" };
  }
}
