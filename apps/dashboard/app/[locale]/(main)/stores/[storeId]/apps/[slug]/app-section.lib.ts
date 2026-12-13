import type { AppManifest } from "@workspace/apps";

/**
 * The dashboard section an App Center app belongs to (ROADMAP.md F-145f): its
 * header says "Part of: Marketing › Offers" and links there. The App Center
 * list itself is unchanged. `section` is a `nav` key and `page` a key of
 * `nav` (offers) or `storeSettingsMenu` (the settings pages).
 */
export type AppSection =
  | { section: "marketing"; page: "offers"; href: string }
  | { section: "settingsGroup"; page: "tracking" | "delivery" | "payments"; href: string };

/** The offer tools on the Offers page (offers.lib.ts). */
const OFFER_APPS: readonly string[] = ["cross_sell", "downsell", "quantity_offers", "bundles", "sales_popup"];

/** The apps Store settings › Tracking & pixels lists (settings/tracking/page.tsx). */
const TRACKING_APPS: readonly string[] = [
  "meta_pixel",
  "tiktok_pixel",
  "snapchat_pixel",
  "meta_capi",
  "google_analytics",
  "google_tag_manager",
  "google_search_console",
];

export function appSection(app: Pick<AppManifest, "id" | "category">, storeId: string): AppSection | null {
  const store = `/stores/${encodeURIComponent(storeId)}`;
  if (OFFER_APPS.includes(app.id)) return { section: "marketing", page: "offers", href: `${store}/offers` };
  if (TRACKING_APPS.includes(app.id)) return { section: "settingsGroup", page: "tracking", href: `${store}/settings/tracking` };
  // Shipping carriers and card gateways are set up from Delivery prices and Payments.
  if (app.category === "shipping") return { section: "settingsGroup", page: "delivery", href: `${store}/settings/delivery` };
  if (app.category === "payments") return { section: "settingsGroup", page: "payments", href: `${store}/settings/payments` };
  return null;
}
