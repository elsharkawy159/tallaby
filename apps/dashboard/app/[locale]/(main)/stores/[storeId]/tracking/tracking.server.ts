"use server";

import { logServerError } from "@workspace/db/log";
import { isPixelProvider, type PixelProvider } from "@workspace/lib/integrations";
import { disconnectStoreIntegration, savePixelIds, type StoreIntegrationSummary } from "@workspace/lib/integrations/server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { afterAppChange, appsAccessError, appsSaveLimiter } from "../apps/apps-action.lib";
import type { StoreAppsErrorKey, StoreAppsResult } from "../apps/apps.dto";

const ERRORS: Record<string, StoreAppsErrorKey> = {
  invalid_id: "invalidId",
  too_many: "tooManyPixels",
  unsupported: "notAvailable",
  not_available: "notAvailable",
  store_read_only: "readOnly",
  not_found: "notFound",
};

/**
 * Tracking tools › Pixel settings (ROADMAP.md F-120): saves the store's whole
 * pixel list for one platform, main one first. An empty list disconnects the
 * app, like its Disconnect button. storeId is explicit and re-checked; every
 * id is validated again in the lib. Returns null when nothing is connected.
 */
export async function saveStorePixels(
  storeId: string,
  provider: PixelProvider,
  ids: string[],
): Promise<StoreAppsResult<StoreIntegrationSummary | null>> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "integrations.manage", { forWrite: true });
    if (!appsSaveLimiter.check(`apps:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    if (!isPixelProvider(provider) || !Array.isArray(ids)) return { success: false, error: "notAvailable" };

    const result = ids.length
      ? await savePixelIds(seller.sellerId, seller.userId, store.id, provider, ids)
      : await disconnectStoreIntegration(seller.sellerId, store.id, provider);
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };

    await afterAppChange(seller.sellerId, store.id, provider);
    return { success: true, data: result.data };
  } catch (error) {
    const denied = appsAccessError(error);
    if (denied) return denied;
    logServerError("integration", "pixel save failed", { storeId: String(storeId), provider: String(provider) }, error);
    return { success: false, error: "generic" };
  }
}
