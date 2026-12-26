"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { applyInvalidation, invalidateStorefront } from "@workspace/cache";
import { and, db, eq, sql, stores } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { installStoreApp, uninstallStoreApp } from "@workspace/lib/billing/apps";
import { COUNTDOWN_BAR_APP, normalizeCountdownBarInput, type StoreCountdownBar } from "@workspace/lib/stores/countdown-bar";
import { TRUST_BADGES_APP, normalizeTrustBadgesInput, type StoreTrustBadges } from "@workspace/lib/stores/trust-badges";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { afterAppChange, appsSaveLimiter } from "../../apps-action.lib";

/**
 * Store › Apps › Trust badges and Countdown bar (F-124j, F-124k). storeId is
 * explicit and re-checked with requireStoreOrStaff (owner, or
 * integrations.manage staff, F-09d); input is cleaned again on the server and
 * saved under the app's own key of `stores.settings` (other keys kept).
 * Saving works while the app is not installed; the storefront shows nothing
 * until it is. The storefront profile carrying the settings is cached, so the
 * store's hosts are invalidated.
 */

const saveLimiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

const SETTINGS_KEY = { [TRUST_BADGES_APP]: "trustBadges", [COUNTDOWN_BAR_APP]: "countdownBar" } as const;
type StorefrontApp = keyof typeof SETTINGS_KEY;

type AccessKey = "readOnly" | "notFound" | "rateLimited" | "generic";
type Failure<E extends string = never> = { success: false; error: AccessKey | E };

function failure(error: unknown, storeId: string, app: StorefrontApp): Failure {
  if (isAccessError(error)) return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
  logServerError("integration", "storefront app action failed", { storeId, app }, error);
  return { success: false, error: "generic" };
}

async function saveSettings<T extends object>(storeId: string, app: StorefrontApp, settings: T): Promise<{ success: true; settings: T } | Failure> {
  try {
    const { seller, store } = await requireStoreOrStaff(storeId, "integrations.manage", { forWrite: true });
    if (!saveLimiter.check(`store-${app}:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    await db
      .update(stores)
      .set({
        settings: sql`coalesce(${stores.settings}, '{}'::jsonb) || jsonb_build_object(${SETTINGS_KEY[app]}::text, ${JSON.stringify(settings)}::jsonb)`,
        updatedAt: sql`now()`,
      })
      .where(and(eq(stores.id, store.id), eq(stores.sellerId, seller.sellerId)));
    revalidateDashboardPath(`/stores/${store.id}/apps/${app.replaceAll("_", "-")}/settings`);
    await applyInvalidation(invalidateStorefront([store.subdomain]), { from: "dashboard", mode: "action" });
    return { success: true, settings };
  } catch (error) {
    return failure(error, storeId, app);
  }
}

export async function saveStoreTrustBadges(storeId: string, input: unknown): Promise<{ success: true; settings: StoreTrustBadges } | Failure> {
  return saveSettings(String(storeId), TRUST_BADGES_APP, normalizeTrustBadgesInput(input));
}

export async function saveStoreCountdownBar(
  storeId: string,
  input: unknown,
): Promise<{ success: true; settings: StoreCountdownBar } | Failure<"invalidLink" | "needsText" | "needsDate">> {
  const normalized = normalizeCountdownBarInput(input);
  if (!normalized.success) return normalized;
  return saveSettings(String(storeId), COUNTDOWN_BAR_APP, normalized.settings);
}

/** Installs or removes one of the two apps (free, through the install engine). Any other app key is refused. */
export async function setStorefrontAppInstalled(storeId: string, app: StorefrontApp, installed: boolean): Promise<{ success: true } | Failure> {
  if (!Object.hasOwn(SETTINGS_KEY, app)) return { success: false, error: "notFound" };
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "integrations.manage", { forWrite: true });
    if (!appsSaveLimiter.check(`apps:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    const target = { sellerId: seller.sellerId, storeId: store.id, appKey: app };
    if (installed === true) {
      const result = await installStoreApp({ ...target, actorId: seller.userId });
      if (!result.success && result.error !== "already_installed") return { success: false, error: "generic" };
    } else {
      // Already removed (another tab) is what the seller asked for.
      await uninstallStoreApp(target);
    }
    await afterAppChange(seller.sellerId, store.id, app);
    return { success: true };
  } catch (error) {
    return failure(error, String(storeId), app);
  }
}
