"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { applyInvalidation, invalidateStorefront } from "@workspace/cache";
import { updateStoreSettings } from "@workspace/lib/stores/server";
import { isAccessError, requireStore, resolveStaffStore } from "@/lib/auth/require-seller.server";
import { runStorefrontUiFill } from "@/lib/stores/storefront-ui-fill.server";
import type { StoreSettingsResult } from "./store-settings.dto";

/**
 * Store settings › General (PLAN.md §7.3, P3-03). Every call
 * carries the storeId explicitly and re-checks ownership with requireStore;
 * the payload is validated by the strict schemas in @workspace/lib/stores.
 */

async function afterSave(storeId: string, subdomain: string) {
  // The storefront caches the store profile by subdomain; the primary store's
  // values reach it through the 0050 sellers mirror.
  await applyInvalidation(invalidateStorefront([subdomain]), { from: "dashboard", mode: "action" });
  revalidateDashboardPath("/stores/[storeId]/settings", "layout");
  revalidatePath("/", "layout");
}

function failure(error: unknown): StoreSettingsResult {
  if (isAccessError(error)) {
    return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
  }
  console.error("[store-settings] save failed", error);
  return { success: false, error: "generic" };
}

/** What Website › Design and Header & footer save here: the only keys website staff may change (F-09d). */
const WEBSITE_BRAND_KEYS: ReadonlySet<string> = new Set(["logoUrl", "faviconUrl"]);

function isWebsiteBrandOnly(input: unknown): boolean {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const keys = Object.keys(input);
  return keys.length > 0 && keys.every((key) => WEBSITE_BRAND_KEYS.has(key));
}

export async function saveStoreGeneral(storeId: string, input: unknown): Promise<StoreSettingsResult> {
  try {
    // A staff member of this shared store saves in the OWNER's account (F-09d): the logo and the
    // tab icon alone need website.manage (Website › Design, Header & footer), anything else
    // store.settings (manager). Every owner, as before.
    const permission = isWebsiteBrandOnly(input) ? "website.manage" : "store.settings";
    const shared = await resolveStaffStore(String(storeId), permission, { forWrite: true });
    const { seller, store } = shared ?? (await requireStore(String(storeId), { forWrite: true }));
    const result = await updateStoreSettings(seller.sellerId, store.id, input as never);
    if (!result.success) {
      const error = result.error;
      return {
        success: false,
        error: error === "invalid_input" ? "invalidInput" : error === "language_limit" ? "languageLimit" : error === "store_read_only" ? "readOnly" : "notFound",
      };
    }
    await afterSave(store.id, store.subdomain);
    // A newly queued language gets a first fill right after the response (F-144a);
    // best-effort: the cron continues it every 10 minutes if this one is cut short.
    if (result.data.queuedUiLanguages) {
      after(async () => {
        try {
          await runStorefrontUiFill({ budgetMs: 250_000 });
        } catch (error) {
          console.error("[store-settings] storefront UI words fill failed", error instanceof Error ? error.name : "unknown");
        }
      });
    }
    return { success: true };
  } catch (error) {
    return failure(error);
  }
}
