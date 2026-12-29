import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { applyInvalidation, invalidateStoreIntegrations, invalidateStoreSizeCharts } from "@workspace/cache";
import { getApp } from "@workspace/apps";
import { isAccessError, resolveStaffStore } from "@/lib/auth/require-seller.server";
import { requireProductStore, type ProductStoreContext } from "@/lib/products/product-store.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { revalidateAppHome } from "./app-home.server";
import type { StoreAppsResult } from "./apps.dto";

/** Shared by the Apps server actions (PLAN.md §9, P7-02 … P7-07). */

export const appsSaveLimiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

/**
 * `requireProductStore` for an app action that writes product-linked data of
 * the store (size chart targets, downsell offers). The owner: exactly
 * `requireProductStore(storeId)`. A staff member of this shared store needs
 * marketing.edit (F-196: they are marketing tools) and gets the OWNER's account.
 */
export async function requireProductStoreForApp(storeId: string): Promise<ProductStoreContext> {
  const shared = await resolveStaffStore(storeId, "marketing.edit", { forWrite: true });
  return shared ? requireProductStore(storeId, { staff: "products.lookup" }) : requireProductStore(storeId);
}

export function appsAccessError(error: unknown): StoreAppsResult<never> | null {
  if (!isAccessError(error)) return null;
  return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
}

/**
 * Invalidates that store's integrations tag only (plus its size-chart tag when
 * the Size chart app changed: product pages read both) and refreshes the App
 * Center list and, when `appKey` names an app, that app's pages (F-93)
 * and, for a built-in feature, its own page (F-193).
 */
export async function afterAppChange(sellerId: string, storeId: string, appKey?: string): Promise<void> {
  await applyInvalidation(invalidateStoreIntegrations(sellerId, storeId), { from: "dashboard", mode: "action" });
  if (appKey === "size_chart") await applyInvalidation(invalidateStoreSizeCharts(sellerId, storeId), { from: "dashboard", mode: "action" });
  revalidateDashboardPath(`/stores/${storeId}/apps`);
  const app = appKey ? getApp(appKey) : null;
  if (app) {
    revalidateDashboardPath(`/stores/${storeId}/apps/${app.slug}`);
    revalidateDashboardPath(`/stores/${storeId}/apps/${app.slug}/settings`);
    revalidateAppHome(storeId, app.id);
  }
}
