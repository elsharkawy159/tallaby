"use server";

import { getTranslations } from "next-intl/server";
import { readGoogleClientEnv, SHEET_COLUMNS } from "@workspace/lib/integrations";
import {
  createStoreSpreadsheet,
  exportStoreOrdersToSheet,
  type ExportSummary,
} from "@workspace/lib/integrations/server";
import { AccessError, requireOrdersStore, resolveSharedStore } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { afterAppChange, appsAccessError } from "./apps-action.lib";
import type { StoreAppsErrorKey, StoreAppsResult } from "./apps.dto";

/**
 * Store › Apps › Google Sheets (PLAN.md §9.2, P7-06): create the sheet and
 * export that store's orders on demand. Not reachable when the Google OAuth
 * env is unset (the page shows the app as "Soon").
 *
 * Staff (F-09d): a manager of a shared store (integrations.manage) creates the
 * sheet; exporting orders also needs orders.view and customers.view (names and
 * phones, T9) and the OWNER's order lock applies. The sheet has no fee or
 * wallet column. Every query uses the OWNER's account and this store.
 */

const limiter = createRateLimiter({ limit: 20, windowMs: 10 * 60_000 });

const ERRORS: Record<string, StoreAppsErrorKey> = {
  not_connected: "notConnected",
  store_read_only: "readOnly",
  auth: "googleFailed",
  failed: "googleFailed",
  no_sheet: "noSheet",
  plan_required: "planRequired",
};

async function sheetHeaders(): Promise<string[]> {
  const t = await getTranslations("storeApps.googleSheets.columns");
  return SHEET_COLUMNS.map((column) => t(column));
}

export async function createGoogleSheet(storeId: string): Promise<StoreAppsResult<{ spreadsheetId: string }>> {
  try {
    const client = readGoogleClientEnv();
    if (!client) return { success: false, error: "notAvailable" };
    const { seller, store } = await requireStoreOrStaff(String(storeId), "integrations.manage", { forWrite: true });
    if (!limiter.check(`google:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    const t = await getTranslations("storeApps.googleSheets");
    const result = await createStoreSpreadsheet(
      seller.sellerId,
      store.id,
      { title: t("sheetTitle", { store: store.name }), headers: await sheetHeaders() },
      client,
    );
    await afterAppChange(seller.sellerId, store.id);
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };
    return { success: true, data: result.data };
  } catch (error) {
    const denied = appsAccessError(error);
    if (denied) return denied;
    console.error("[store-apps] google sheet create failed", (error as Error)?.name);
    return { success: false, error: "generic" };
  }
}

export async function exportOrdersToGoogleSheet(storeId: string): Promise<StoreAppsResult<ExportSummary>> {
  try {
    const client = readGoogleClientEnv();
    if (!client) return { success: false, error: "notAvailable" };
    const shared = await resolveSharedStore(String(storeId), "integrations.manage");
    if (shared && !(shared.actor.permissions.includes("orders.view") && shared.actor.permissions.includes("customers.view"))) {
      throw new AccessError("forbidden");
    }
    const { seller, store } = shared ?? (await requireOrdersStore(String(storeId)));
    if (!limiter.check(`google:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    const result = await exportStoreOrdersToSheet(seller.sellerId, store.id, client);
    await afterAppChange(seller.sellerId, store.id);
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "generic" };
    return { success: true, data: result.data };
  } catch (error) {
    const denied = appsAccessError(error);
    if (denied) return denied;
    console.error("[store-apps] google export failed", (error as Error)?.name);
    return { success: false, error: "generic" };
  }
}
