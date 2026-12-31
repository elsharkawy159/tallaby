"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { logServerError } from "@workspace/db/log";
import type { ShipbluSettingsInput } from "@workspace/lib/integrations";
import { saveShipbluKey, saveShipbluSettings, type ShipbluOverview } from "@workspace/lib/integrations/server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { afterAppChange, appsAccessError, appsSaveLimiter } from "../../apps-action.lib";
import type { StoreAppsErrorKey, StoreAppsResult } from "../../apps.dto";

/** Store › Apps › ShipBlu (F-210). The key is checked at ShipBlu, then encrypted; nothing sent back contains it. */

/** Each check calls ShipBlu with what was pasted: 5 a minute per store stops key-guessing through us. */
const verifyLimiter = createRateLimiter({ limit: 5, windowMs: 60_000 });

const ERRORS: Record<string, StoreAppsErrorKey> = {
  invalid_key: "shipbluInvalidKey",
  key_required: "shipbluKeyRequired",
  key_rejected: "shipbluKeyRejected",
  shipblu_unreachable: "shipbluUnreachable",
  invalid_settings: "invalidSettings",
  not_available: "notAvailable",
  store_read_only: "readOnly",
  not_found: "notFound",
  not_connected: "notConnected",
};

async function afterShipbluChange(sellerId: string, storeId: string): Promise<void> {
  await afterAppChange(sellerId, storeId);
  revalidateDashboardPath(`/stores/${storeId}/apps/shipblu`);
  revalidateDashboardPath(`/stores/${storeId}/apps/shipblu/settings`);
  revalidateDashboardPath(`/stores/${storeId}/settings/delivery`);
}

/** Connects, or replaces the key. An empty key checks the saved one again ("Test connection"). */
export async function verifyShipbluKey(storeId: string, apiKey: string): Promise<StoreAppsResult<ShipbluOverview>> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "integrations.manage", { forWrite: true });
    if (!verifyLimiter.check(`shipblu-verify:${store.id}`)) return { success: false, error: "rateLimited" };

    const result = await saveShipbluKey(seller.sellerId, seller.userId, store.id, typeof apiKey === "string" ? apiKey : "");
    await afterShipbluChange(seller.sellerId, store.id);
    return result.success ? result : { success: false, error: ERRORS[result.error] ?? "generic" };
  } catch (error) {
    const denied = appsAccessError(error);
    if (denied) return denied;
    // The name only: an error object could carry the submitted key.
    console.error("[store-apps] shipblu verify failed", (error as Error)?.name);
    return { success: false, error: "generic" };
  }
}

export async function updateShipbluSettings(storeId: string, input: ShipbluSettingsInput): Promise<StoreAppsResult<ShipbluOverview>> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "integrations.manage", { forWrite: true });
    if (!appsSaveLimiter.check(`apps:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    const result = await saveShipbluSettings(seller.sellerId, store.id, input);
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };
    await afterShipbluChange(seller.sellerId, store.id);
    return result;
  } catch (error) {
    const denied = appsAccessError(error);
    if (denied) return denied;
    logServerError("integration", "shipblu settings failed", { storeId: String(storeId) }, error);
    return { success: false, error: "generic" };
  }
}
