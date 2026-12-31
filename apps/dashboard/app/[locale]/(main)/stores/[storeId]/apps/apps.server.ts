"use server";

import { STORE_CHAT_APP } from "@workspace/chat-agent/settings";
import { logServerError } from "@workspace/db/log";
import { installStoreApp, uninstallStoreApp, type AppInstallError } from "@workspace/lib/billing/apps";
import {
  connectIdentifierIntegration,
  requestStoreApp,
  disconnectGoogleSheets,
  disconnectShipblu,
  disconnectStoreIntegration,
  type StoreIntegrationSummary,
} from "@workspace/lib/integrations/server";
import { ORDER_EMAILS_APP, setOrderEmailsInstalled, WHATSAPP_APP } from "@workspace/lib/order-messages/server";
import { setStoreWhatsAppEnabled } from "@workspace/lib/whatsapp/store/server";
import { getApp } from "@workspace/apps";
import { requireStore } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { appPermission, providerApp, staffMayUseApp } from "./app-staff.lib";
import { isStoreChatOpen } from "./app-center.data";
import { afterAppChange, appsAccessError, appsSaveLimiter } from "./apps-action.lib";
import type { StoreAppsErrorKey, StoreAppsResult } from "./apps.dto";

/**
 * Store › Apps (PLAN.md §9, P7-02). storeId is explicit and re-checked with
 * requireStore; only a validated public id is stored. A change invalidates
 * that store's tracking tag only, so its storefront picks it up at once.
 *
 * Staff (F-09d): a manager of a shared store (integrations.manage) connects,
 * requests and disconnects apps, in the OWNER's account; installing or
 * removing goes through `requireInstallAccess`: only free apps that aren't
 * owner only (app-staff.lib.ts), since a paid one charges the owner's wallet.
 */

/**
 * The store for installing or removing `appKey`: exactly `requireStore` for
 * the owner; a staff member with integrations.manage only for a free app that
 * isn't owner only (else `not_found`, as for any other refused store).
 */
async function requireInstallAccess(storeId: string, appKey: string) {
  const app = getApp(appKey);
  return app && staffMayUseApp(app)
    ? requireStoreOrStaff(storeId, appPermission(app), { forWrite: true })
    : requireStore(storeId, { forWrite: true });
}

/** `requireInstallAccess` for a connection: staff only for a provider of an app they may use (never a payment gateway). */
async function requireProviderAccess(storeId: string, provider: string) {
  const app = providerApp(provider);
  return app && staffMayUseApp(app)
    ? requireStoreOrStaff(storeId, appPermission(app), { forWrite: true })
    : requireStore(storeId, { forWrite: true });
}

const ERRORS: Record<string, StoreAppsErrorKey> = {
  invalid_id: "invalidId",
  unsupported: "notAvailable",
  not_available: "notAvailable",
  store_read_only: "readOnly",
  not_found: "notFound",
};

export async function connectStoreApp(
  storeId: string,
  provider: string,
  id: string,
): Promise<StoreAppsResult<StoreIntegrationSummary>> {
  try {
    const { seller, store } = await requireProviderAccess(String(storeId), String(provider));
    if (!appsSaveLimiter.check(`apps:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    const result = await connectIdentifierIntegration(seller.sellerId, seller.userId, store.id, String(provider), id);
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };

    await afterAppChange(seller.sellerId, store.id, String(provider));
    return { success: true, data: result.data };
  } catch (error) {
    const denied = appsAccessError(error);
    if (denied) return denied;
    logServerError("integration", "connect failed", { storeId: String(storeId), provider: String(provider) }, error);
    return { success: false, error: "generic" };
  }
}

/**
 * The order message apps (F-127) are on by default and keep their own switch,
 * not an install row. Null for every other app; false when it can't change now
 * (WhatsApp while Admin has it off).
 */
async function setOrderMessageApp(sellerId: string, storeId: string, appKey: string, on: boolean): Promise<boolean | null> {
  if (appKey === WHATSAPP_APP) return (await setStoreWhatsAppEnabled(sellerId, storeId, on)).success;
  if (appKey !== ORDER_EMAILS_APP) return null;
  await setOrderEmailsInstalled(sellerId, storeId, on);
  return true;
}

const INSTALL_ERRORS: Partial<Record<AppInstallError, StoreAppsErrorKey>> = {
  not_available: "notAvailable",
  not_live: "notLive",
  not_found: "notFound",
  already_installed: "alreadyInstalled",
  insufficient_balance: "insufficientBalance",
  wallet_inactive: "walletInactive",
};

/** Asks for an app that isn't open yet (F-62). Saved once per store; the Admin bell announces it. */
export async function requestApp(storeId: string, appKey: string): Promise<StoreAppsResult<null>> {
  try {
    const { seller, store } = await requireInstallAccess(String(storeId), String(appKey));
    if (!appsSaveLimiter.check(`apps:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    const result = await requestStoreApp({
      sellerId: seller.sellerId,
      storeId: store.id,
      appKey: String(appKey),
      actorId: seller.userId,
    });
    if (!result.success) return { success: false, error: "notAvailable" };
    return { success: true, data: null };
  } catch (error) {
    const denied = appsAccessError(error);
    if (denied) return denied;
    logServerError("integration", "app request failed", { storeId: String(storeId), appKey: String(appKey) }, error);
    return { success: false, error: "generic" };
  }
}

/** Installs a catalog app. The price comes from the catalog; a paid app is charged to the store wallet (F-47). */
export async function installApp(storeId: string, appKey: string): Promise<StoreAppsResult<null>> {
  try {
    const { seller, store } = await requireInstallAccess(String(storeId), String(appKey));
    if (!appsSaveLimiter.check(`apps:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    const turnedOn = await setOrderMessageApp(seller.sellerId, store.id, String(appKey), true);
    if (turnedOn === false) return { success: false, error: "notAvailable" };
    if (turnedOn) {
      await afterAppChange(seller.sellerId, store.id, String(appKey));
      return { success: true, data: null };
    }

    if (appKey === STORE_CHAT_APP && !(await isStoreChatOpen(seller.sellerId, store.id))) return { success: false, error: "notAvailable" };
    const result = await installStoreApp({
      sellerId: seller.sellerId,
      storeId: store.id,
      appKey: String(appKey),
      actorId: seller.userId,
    });
    if (!result.success) return { success: false, error: INSTALL_ERRORS[result.error] ?? "generic" };

    await afterAppChange(seller.sellerId, store.id, String(appKey));
    return { success: true, data: null };
  } catch (error) {
    const denied = appsAccessError(error);
    if (denied) return denied;
    logServerError("integration", "app install failed", { storeId: String(storeId), appKey: String(appKey) }, error);
    return { success: false, error: "generic" };
  }
}

/** Removes an installed app. `endsAt` is set when a paid month keeps it until then (F-47). */
export async function uninstallApp(storeId: string, appKey: string): Promise<StoreAppsResult<{ endsAt: string | null }>> {
  try {
    const { seller, store } = await requireInstallAccess(String(storeId), String(appKey));
    if (!appsSaveLimiter.check(`apps:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    const turnedOff = await setOrderMessageApp(seller.sellerId, store.id, String(appKey), false);
    if (turnedOff === false) return { success: false, error: "notAvailable" };
    if (turnedOff) {
      await afterAppChange(seller.sellerId, store.id, String(appKey));
      return { success: true, data: { endsAt: null } };
    }

    const result = await uninstallStoreApp({ sellerId: seller.sellerId, storeId: store.id, appKey: String(appKey) });
    if (!result.success) return { success: false, error: "notInstalled" };

    await afterAppChange(seller.sellerId, store.id, String(appKey));
    return { success: true, data: { endsAt: result.endsAt } };
  } catch (error) {
    const denied = appsAccessError(error);
    if (denied) return denied;
    logServerError("integration", "app uninstall failed", { storeId: String(storeId), appKey: String(appKey) }, error);
    return { success: false, error: "generic" };
  }
}

export async function disconnectStoreApp(storeId: string, provider: string): Promise<StoreAppsResult<null>> {
  try {
    const { seller, store } = await requireProviderAccess(String(storeId), String(provider));
    if (!appsSaveLimiter.check(`apps:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    // Google Sheets also revokes its token at Google (P7-06), and ShipBlu's webhook is removed there (F-210).
    const result =
      provider === "google_sheets"
        ? await disconnectGoogleSheets(seller.sellerId, store.id)
        : provider === "shipblu"
          ? await disconnectShipblu(seller.sellerId, store.id)
          : await disconnectStoreIntegration(seller.sellerId, store.id, String(provider));
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };

    await afterAppChange(seller.sellerId, store.id, String(provider));
    return { success: true, data: null };
  } catch (error) {
    const denied = appsAccessError(error);
    if (denied) return denied;
    logServerError("integration", "disconnect failed", { storeId: String(storeId), provider: String(provider) }, error);
    return { success: false, error: "generic" };
  }
}
