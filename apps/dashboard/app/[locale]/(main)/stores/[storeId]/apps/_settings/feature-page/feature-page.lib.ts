import type { AppFeaturePage } from "@workspace/apps";

const store = (storeId: string) => `/stores/${encodeURIComponent(storeId)}`;

/**
 * Where each `feature_page` app's own dashboard page is (owner, 2026-11-27):
 * every one is under the tile's store (`/stores/<id>/…`; the coupons, marketing,
 * reviews and subscribers pages moved there in F-145d), and the page it opens
 * checks the store against the session. Typed as a full Record, so a new
 * APP_FEATURE_PAGES key does not compile without its page.
 */
export const FEATURE_PAGE_HREFS: Record<AppFeaturePage, (storeId: string) => string> = {
  coupons: (storeId) => `${store(storeId)}/coupons`,
  automatic_discounts: (storeId) => `${store(storeId)}/marketing/discounts`,
  quantity_offers: (storeId) => `${store(storeId)}/products`,
  bundles: (storeId) => `${store(storeId)}/products?tab=bundles`,
  email_campaigns: (storeId) => `${store(storeId)}/marketing/emails`,
  catalog_share: (storeId) => `${store(storeId)}/marketing/catalog`,
  order_protection: (storeId) => `${store(storeId)}/settings/protection`,
  missed_orders: (storeId) => `${store(storeId)}/orders/missed`,
  store_app: (storeId) => `${store(storeId)}/settings/app`,
  languages: (storeId) => `${store(storeId)}/settings#languages`,
  shoppable_gallery: (storeId) => `${store(storeId)}/editor`,
  min_order: (storeId) => `${store(storeId)}/settings/checkout#min-order`,
  customers: (storeId) => `${store(storeId)}/customers`,
  inventory: (storeId) => `${store(storeId)}/products/inventory`,
  cod_deposit: (storeId) => `${store(storeId)}/settings/payments`,
  reviews: (storeId) => `${store(storeId)}/reviews`,
  tallaby_souq: (storeId) => `${store(storeId)}/settings/souq`,
  custom_domain: (storeId) => `${store(storeId)}/settings/domain`,
  customer_requirements: (storeId) => `${store(storeId)}/products`,
  newsletter_subscribers: (storeId) => `${store(storeId)}/subscribers`,
  forms: (storeId) => `${store(storeId)}/website/forms`,
  blog: (storeId) => `${store(storeId)}/website/blog`,
  checkout_form: (storeId) => `${store(storeId)}/settings/checkout#checkout-form`,
  store_seo: (storeId) => `${store(storeId)}/settings/seo`,
  free_shipping: (storeId) => `${store(storeId)}/settings/delivery#free-shipping`,
  delivery_rules: (storeId) => `${store(storeId)}/settings/delivery#shipping-rules`,
  own_riders: (storeId) => `${store(storeId)}/orders/riders`,
  pre_order: (storeId) => `${store(storeId)}/products`,
  digital_products: (storeId) => `${store(storeId)}/products/add`,
  staff: (storeId) => `${store(storeId)}/settings/staff`,
  phone_alerts: (storeId) => `${store(storeId)}/settings/notifications`,
  store_visits: (storeId) => `${store(storeId)}/reports/statistics?metric=visits`,
  product_import: (storeId) => `${store(storeId)}/products/add/from-file`,
};

export function featurePageHref(page: AppFeaturePage, storeId: string): string {
  return FEATURE_PAGE_HREFS[page](storeId);
}
