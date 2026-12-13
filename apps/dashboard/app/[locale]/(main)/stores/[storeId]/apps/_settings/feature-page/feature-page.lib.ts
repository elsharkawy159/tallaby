import type { AppFeaturePage } from "@workspace/apps";
import { accountPageHref } from "@/lib/stores/open-store.lib";

/**
 * Where each `feature_page` app's own dashboard page is (owner, 2026-11-27).
 * Store-scoped pages (`/stores/<id>/…`) get this store. Account-level pages
 * (/coupons, /reviews, /marketing/…) show the sidebar's selected
 * store, so featurePageLinkHref opens them through the open-store route, which
 * selects this store first (docs/dashboard-ux-map.md §5.1 B1). Typed as a full
 * Record, so a new APP_FEATURE_PAGES key does not compile without its page.
 */
export const FEATURE_PAGE_HREFS: Record<AppFeaturePage, (storeId: string) => string> = {
  coupons: () => "/coupons",
  automatic_discounts: () => "/marketing/discounts",
  quantity_offers: (storeId) => `/stores/${encodeURIComponent(storeId)}/products`,
  bundles: (storeId) => `/stores/${encodeURIComponent(storeId)}/products?tab=bundles`,
  email_campaigns: () => "/marketing/emails",
  catalog_share: () => "/marketing/catalog",
  order_protection: (storeId) => `/stores/${encodeURIComponent(storeId)}/settings/protection`,
  missed_orders: (storeId) => `/stores/${encodeURIComponent(storeId)}/orders/missed`,
  store_app: (storeId) => `/stores/${encodeURIComponent(storeId)}/settings/app`,
  languages: (storeId) => `/stores/${encodeURIComponent(storeId)}/settings#languages`,
  shoppable_gallery: (storeId) => `/stores/${encodeURIComponent(storeId)}/editor`,
  min_order: (storeId) => `/stores/${encodeURIComponent(storeId)}/settings/checkout#min-order`,
  customers: (storeId) => `/stores/${encodeURIComponent(storeId)}/customers`,
  inventory: (storeId) => `/stores/${encodeURIComponent(storeId)}/products/inventory`,
  cod_deposit: (storeId) => `/stores/${encodeURIComponent(storeId)}/settings/payments`,
  reviews: () => "/reviews",
  tallaby_souq: (storeId) => `/stores/${encodeURIComponent(storeId)}/settings/souq`,
  custom_domain: (storeId) => `/stores/${encodeURIComponent(storeId)}/settings/domain`,
  customer_requirements: (storeId) => `/stores/${encodeURIComponent(storeId)}/products`,
  newsletter_subscribers: () => "/marketing/subscribers",
};

export function featurePageHref(page: AppFeaturePage, storeId: string): string {
  return FEATURE_PAGE_HREFS[page](storeId);
}

/** An account-level page: it follows the selected store, not a store in its URL. */
export function isAccountLevelFeaturePage(page: AppFeaturePage, storeId: string): boolean {
  return !featurePageHref(page, storeId).startsWith("/stores/");
}

/**
 * The tile's link for `storeId`: the page itself for a store-scoped page or when
 * `storeId` is already the selected store, else the open-store route that selects
 * `storeId` and then opens the page (`localize` adds the locale prefix).
 */
export function featurePageLinkHref(
  page: AppFeaturePage,
  storeId: string,
  selectedStoreId: string | null,
  localize: (path: string) => string,
): string {
  const path = featurePageHref(page, storeId);
  return isAccountLevelFeaturePage(page, storeId) ? accountPageHref(path, storeId, selectedStoreId, localize) : path;
}
