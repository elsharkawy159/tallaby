/**
 * Where the store's /products page puts its filters (F-154e). Pure, safe on
 * the client. Saved in `stores.settings.shopFilters` (no migration); `auto`
 * is the default and is stored as no key at all.
 */

export const SHOP_FILTERS_SETTINGS = ["auto", "side", "top", "off"] as const;
export type ShopFiltersSetting = (typeof SHOP_FILTERS_SETTINGS)[number];
export type ShopFiltersLayout = "side" | "top" | "off";

/** Themes whose default is the top bar: the simple women's boutique ones. */
export const SHOP_FILTERS_TOP_TEMPLATES: readonly string[] = ["jouri", "siyyan", "khuzama"];

export function isShopFiltersSetting(value: unknown): value is ShopFiltersSetting {
  return typeof value === "string" && (SHOP_FILTERS_SETTINGS as readonly string[]).includes(value);
}

/** The saved setting from `stores.settings`, re-validated. Anything else is "auto". */
export function parseShopFiltersSetting(settings: unknown): ShopFiltersSetting {
  const value = (settings as { shopFilters?: unknown } | null | undefined)?.shopFilters;
  return isShopFiltersSetting(value) ? value : "auto";
}

/** The layout the page uses: the seller's pick, or for `auto` the theme's default. */
export function shopFiltersLayout(setting: ShopFiltersSetting, templateKey: string | null): ShopFiltersLayout {
  if (setting !== "auto") return setting;
  return templateKey && SHOP_FILTERS_TOP_TEMPLATES.includes(templateKey) ? "top" : "side";
}
