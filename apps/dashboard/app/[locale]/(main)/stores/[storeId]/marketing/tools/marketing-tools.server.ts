"use server";

import { applyInvalidation, invalidateStoreCatalog } from "@workspace/cache";
import { and, db, eq, sql, stores } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { COUNTDOWN_BAR_APP } from "@workspace/lib/stores/countdown-bar";
import type { OfferSwitch } from "@workspace/lib/stores/offer-switches";
import { parseStoreSalesPopup } from "@workspace/lib/stores/sales-popup";
import { getStore } from "@workspace/lib/stores/server";
import { TRUST_BADGES_APP } from "@workspace/lib/stores/trust-badges";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { setDownsellAppInstalled } from "../../apps/_settings/downsell/downsell.server";
import { setSizeChartAppInstalled } from "../../apps/_settings/size-chart/size-chart.server";
import { setStorefrontAppInstalled } from "../../apps/_settings/storefront-apps/storefront-apps.server";
import { marketingToolsHref } from "../../apps/app-home.lib";
import { saveStoreCrossSell } from "../../settings/checkout/cross-sell-switch.server";
import { saveStoreSalesPopup } from "../../settings/sales-popup/sales-popup.server";
import { isSwitchableTool, type SwitchableTool } from "./marketing-tools.lib";

const ERRORS = ["readOnly", "notFound", "rateLimited"] as const;
export type MarketingToolResult = { success: true } | { success: false; error: (typeof ERRORS)[number] | "generic" };

const limiter = createRateLimiter({ limit: 60, windowMs: 10 * 60_000 });

type SwitchResult = { success: boolean; error?: string };
type Access = Awaited<ReturnType<typeof requireStoreOrStaff>>;

/**
 * Turns one marketing tool on or off for a store (F-193). Each tool keeps the
 * switch it always had, through that tool's own action, which checks the store
 * and the person's permission again. Settings and offers stay saved.
 */
export async function setMarketingTool(storeId: string, tool: SwitchableTool, on: boolean): Promise<MarketingToolResult> {
  if (!isSwitchableTool(tool)) return { success: false, error: "notFound" };
  try {
    const access = await requireStoreOrStaff(String(storeId), "marketing.manage", { forWrite: true });
    if (!limiter.check(`marketing-tools:${access.seller.sellerId}`)) return { success: false, error: "rateLimited" };
    const result = await SWITCHES[tool](access, on === true);
    // Already off (another tab) is what the seller asked for.
    if (!result.success && result.error !== "notInstalled") {
      return { success: false, error: ERRORS.find((key) => key === result.error) ?? "generic" };
    }
    revalidateDashboardPath(marketingToolsHref(access.store.id));
    return { success: true };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    logServerError("integration", "marketing tool switch failed", { storeId: String(storeId), tool }, error);
    return { success: false, error: "generic" };
  }
}

const SWITCHES: Record<SwitchableTool, (access: Access, on: boolean) => Promise<SwitchResult>> = {
  crossSell: ({ store }, on) => saveStoreCrossSell(store.id, on),
  downsell: ({ store }, on) => setDownsellAppInstalled(store.id, on),
  sizeChart: ({ store }, on) => setSizeChartAppInstalled(store.id, on),
  countdownBar: ({ store }, on) => setStorefrontAppInstalled(store.id, COUNTDOWN_BAR_APP, on),
  trustBadges: ({ store }, on) => setStorefrontAppInstalled(store.id, TRUST_BADGES_APP, on),
  salesPopup: switchSalesPopup,
  quantityOffers: (access, on) => switchOffers(access, "quantityOffers", on),
  automaticDiscounts: (access, on) => switchOffers(access, "automaticDiscounts", on),
};

/** Only `enabled` changes: the saved delay and pages go back as they are. */
async function switchSalesPopup({ seller, store }: Access, enabled: boolean): Promise<SwitchResult> {
  const row = await getStore(seller.sellerId, store.id);
  if (!row) return { success: false, error: "notFound" };
  return saveStoreSalesPopup(store.id, { ...parseStoreSalesPopup(row.settings), enabled });
}

/** `stores.settings.offerSwitches`: the cart, checkout and product pages read it (offer-switches.lib.ts). */
async function switchOffers({ seller, store }: Access, key: OfferSwitch, on: boolean): Promise<SwitchResult> {
  await db
    .update(stores)
    .set({
      settings: sql`coalesce(${stores.settings}, '{}'::jsonb) || jsonb_build_object('offerSwitches', coalesce(${stores.settings}->'offerSwitches', '{}'::jsonb) || jsonb_build_object(${key}::text, ${on}::boolean))`,
      updatedAt: sql`now()`,
    })
    .where(and(eq(stores.id, store.id), eq(stores.sellerId, seller.sellerId)));
  await applyInvalidation(invalidateStoreCatalog(seller.sellerId, store.id, store.subdomain), { from: "dashboard", mode: "action" });
  revalidateDashboardPath(`/stores/${store.id}/marketing/discounts`);
  return { success: true };
}
