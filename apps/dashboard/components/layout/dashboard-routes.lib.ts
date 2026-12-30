/**
 * Shared navigation types and helpers. The pages themselves are listed once: the sidebar in
 * components/dashboard/sidebar.config.ts and the store settings menu in
 * store-settings-menu.lib.ts; the command palette derives its list from both
 * (command-palette-pages.lib.ts, F-145e).
 */

/** Keys under the `nav` message namespace. */
export type NavKey =| "dashboard"| "orders"| "products"
  // The landing page of a store shared with the user (F-09c)
  | "sharedStore"
  | "manageProducts"
  | "addProducts"
  | "editProduct"
  | "reviews"
  | "promotions"
  | "advertiseProducts"
  | "reports"
  | "help"
  | "settings"
  | "fulfillment"
  // Sidebar groups and items added with the multi-store sitemap (PLAN.md §7.2)
  | "ordersGroup"
  | "allOrders"
  | "missedOrders"
  | "pendingCarts"
  | "downsell"
  | "crossSelling"
  | "freeShippingMinOrder"
  | "customers"
  | "scanReturns"
  | "deliveryTracking"
  | "fulfillmentShipping"
  | "riders"
  | "shippingSettings"
  | "websiteContent"
  | "websiteOverview"
  | "websiteBuilder"
  | "templates"
  | "designSystem"
  | "pages"
  | "domain"
  | "domainSeo"
  | "seo"
  | "socialMedia"
  | "blogGroup"
  | "blog"
  | "blogCategories"
  | "forms"
  | "mediaLibrary"
  // Marketing tools, Tracking & pixels (F-193), Affiliates (F-199)
  | "marketingTools"
  | "affiliates"
  | "tracking"
  | "marketing"
  | "apps"
  | "finance"
  | "settingsGroup"
  | "storeSettings"
  | "general"
  | "catalog"
  | "paymentMethods"
  | "checkoutForm"
  | "orderProtection"
  | "storeApp"
  | "salesPopup"
  | "policies"
  | "businessContact"
  | "phoneAlerts"
  | "myStores"
  | "deleteAccount"
  | "planUsage"
  | "wallet"
  // Sidebar regrouping (operations / grow / account & help)
  | "walletBalance"
  // Tallaby Pay earnings of a store (F-100f)
  | "tallabyPayEarnings"
  // Store wallet entries, moved off /wallet (owner, 2026-11-27)
  | "transactions"
  | "coupons"
  | "campaigns"
  | "subscribers"
  | "automaticDiscounts"
  | "emailCampaigns"
  | "catalogShare"
  | "accountHelp"
  | "sellerCategories"
  | "sellerBrands"
  | "productTrash"
  // Tallaby Souq listing switch (F-118f)
  | "tallabySouq"
  | "inventory"
  | "storeAnalytics"
  // Reports pages (F-197)
  | "reportProducts"
  | "reportChannels"
  | "reportExpenses"
  | "roadmap"
  // Affiliate program (F-37)
  | "earn"
  // Freelancers and their services (F-182)
  | "freelancers"
  // Sidebar section headings
  | "sectionSell"
  | "sectionStore"
  | "sectionAccount"
  // Sidebar v2 (F-145b)
  | "customersGroup"
  | "insights";

/** True for store-scoped route patterns such as `/stores/[storeId]/settings`. */
export const isStoreScopedHref = (href: string) => href.includes("[storeId]");

/** Fills `[storeId]` in a route pattern; null when it needs a store and there is none. */
export function fillStoreHref(href: string, storeId: string | null | undefined): string | null {
  if (!isStoreScopedHref(href)) return href;
  return storeId ? href.replaceAll("[storeId]", storeId) : null;
}
