import { docsOrigin } from "../storefront/platform-hosts.lib";

/**
 * Which docs page explains each dashboard page and app
 * (docs/superpowers/specs/2026-12-03-docs-site-design.md), for "Learn more" links.
 *
 * - Key: the dashboard route exactly as in `sidebar.config.ts` (with `[storeId]`
 *   and any `#section`), a Store settings page's route, or `app:<id>` with the
 *   app's key in the App Center catalog (`integrations/catalog.ts`).
 * - Value: `/section/slug`, or `/section/slug#heading`. A heading's id is the
 *   English heading's, in both languages, so one value works for both.
 *
 * Pure and edge-safe. Tests in apps/dashboard check that every live page has an
 * entry and that every entry points at a page in both languages.
 */
export const DOCS_LINKS: Readonly<Record<string, DocsPath>> = {
  // Store settings pages that moved in F-145c (Domain, Delivery prices, SEO, Social links)
  // and in F-193 (Tracking & pixels, the marketing tools). Listed first: Mate's "Open the page" takes the first route of a docs page.
  "/stores/[storeId]/settings/domain": "/start/custom-domain",
  "/stores/[storeId]/settings/delivery": "/orders/shipping",
  "/stores/[storeId]/settings/delivery#free-shipping": "/marketing/free-shipping-and-minimum-order",
  // The Price rules card on the delivery page (id="shipping-rules", ROADMAP.md F-150e).
  "/stores/[storeId]/settings/delivery#shipping-rules": "/orders/shipping-rules",
  "/stores/[storeId]/settings/seo": "/content/seo",
  "/stores/[storeId]/settings/social": "/content/social-links",
  "/stores/[storeId]/marketing/tracking": "/connect/tracking",
  "/stores/[storeId]/marketing/tracking/meta-pixel": "/connect/tracking",
  "/stores/[storeId]/marketing/tracking/tiktok-pixel": "/connect/tracking",
  "/stores/[storeId]/marketing/tracking/snapchat-pixel": "/connect/tracking",
  "/stores/[storeId]/marketing/tracking/meta-capi": "/connect/tracking#more-for-meta",
  "/stores/[storeId]/marketing/tracking/google-analytics": "/connect/tracking",
  "/stores/[storeId]/marketing/tracking/google-tag-manager": "/connect/tracking#google-tag-manager",
  "/stores/[storeId]/marketing/tracking/google-search-console": "/marketing/google-search-console",
  "/stores/[storeId]/marketing/tracking/product-feeds": "/connect/product-feeds",
  "/stores/[storeId]/marketing/affiliates": "/marketing/affiliates",
  "/stores/[storeId]/marketing/tools": "/marketing/offers-and-coupons",
  "/stores/[storeId]/marketing/tools/cross-sell": "/marketing/cross-sell",
  "/stores/[storeId]/marketing/tools/downsell": "/marketing/downsell",
  "/stores/[storeId]/marketing/tools/sales-popup": "/marketing/sales-popup",
  "/stores/[storeId]/marketing/tools/countdown-bar": "/apps/countdown-bar",
  "/stores/[storeId]/marketing/tools/trust-badges": "/apps/trust-badges",
  "/stores/[storeId]/marketing/tools/size-chart": "/apps/size-chart",
  "/stores/[storeId]/marketing/tools/qr-codes": "/apps/qr-codes",
  "/stores/[storeId]/settings/price-rounding": "/apps/round-prices",
  "/stores/[storeId]/settings/top-loader": "/apps/top-loader",

  // Home, the store list and the website's address.
  "/": "/start/dashboard-tour",
  "/stores": "/start/several-stores",
  "/stores/[storeId]/website": "/start/publish-your-store",
  // Old address (redirects to settings/domain); kept while the redirect page exists.
  "/stores/[storeId]/website/domain": "/start/custom-domain",

  // Products.
  "/stores/[storeId]/products": "/products/edit-many-products",
  "/stores/[storeId]/products/add": "/products/add-products",
  "/stores/[storeId]/products/add/from-file": "/products/import-products",
  "/stores/[storeId]/products/categories": "/products/categories",
  "/stores/[storeId]/products/brands": "/products/brands",
  "/stores/[storeId]/products/inventory": "/products/inventory",
  // Under the store since F-145d; the old address is kept while its redirect page exists.
  "/stores/[storeId]/reviews": "/products/reviews",
  "/reviews": "/products/reviews",

  // Orders, customers and shipping. Under their store since F-145d; listed before the old
  // addresses so Mate's "Open the page" opens the store's page.
  "/stores/[storeId]/orders": "/orders/manage-orders",
  "/stores/[storeId]/orders/new": "/orders/create-order",
  "/stores/[storeId]/orders/missed": "/orders/missed-orders",
  "/stores/[storeId]/orders/pending-carts": "/orders/missed-orders#pending-carts",
  "/stores/[storeId]/customers": "/orders/customers",
  "/stores/[storeId]/orders/delivery": "/orders/delivery-tracking",
  "/stores/[storeId]/orders/riders": "/orders/riders",
  // Old addresses (redirect to the store's page); kept while the redirect pages exist.
  "/orders": "/orders/manage-orders",
  "/orders/new": "/orders/create-order",
  "/orders/missed": "/orders/missed-orders",
  "/orders/pending-carts": "/orders/missed-orders#pending-carts",
  "/orders/customers": "/orders/customers",
  "/orders/delivery": "/orders/delivery-tracking",
  "/orders/riders": "/orders/riders",
  // Old address (redirects to settings/delivery); kept while the redirect page exists.
  "/stores/[storeId]/shipping": "/orders/shipping",
  "/stores/[storeId]/shipping#free-shipping": "/marketing/free-shipping-and-minimum-order",

  // Money.
  "/wallet": "/payments/wallet",
  "/wallet/transactions": "/payments/wallet#check-your-transactions",
  "/stores/[storeId]/earnings": "/payments/tallaby-pay",
  "/settings/plan": "/payments/plans",
  "/settings/billing": "/payments/plans#see-your-bills-and-invoices",

  // Insights (sidebar since F-145b). Reports and Visits are under the store since F-145d (listed
  // first); the old addresses are kept while their redirect pages exist. `/financial` (Account
  // statements) was merged into Reports (2026-12-14) and is a redirect page too.
  "/stores/[storeId]/reports": "/start/dashboard-tour#reports",
  "/stores/[storeId]/reports/statistics": "/start/dashboard-tour#reports",
  "/stores/[storeId]/reports/products": "/start/dashboard-tour#reports",
  "/stores/[storeId]/reports/channels": "/start/dashboard-tour#reports",
  "/stores/[storeId]/reports/expenses": "/start/dashboard-tour#reports",
  "/financial": "/start/dashboard-tour#reports",
  "/reports": "/start/dashboard-tour#reports",
  "/stores/[storeId]/analytics": "/start/dashboard-tour#reports",

  // Store design.
  "/stores/[storeId]/website/templates": "/design/choose-a-theme",
  "/stores/[storeId]/website/design": "/design/design-system",
  "/stores/[storeId]/editor": "/design/drag-and-drop",
  "/stores/[storeId]/editor/ai": "/design/edit-with-ai",

  // Store settings, the account and help.
  "/stores/[storeId]/settings": "/settings/general",
  // The Products page filters card on General (id="shop-filters", ROADMAP.md F-154).
  "/stores/[storeId]/settings#shop-filters": "/products/products-page",
  "/stores/[storeId]/settings/contact": "/settings/business-and-contact",
  "/stores/[storeId]/settings/policies": "/settings/policies",
  "/stores/[storeId]/settings/app": "/settings/store-app",
  "/stores/[storeId]/settings/payments": "/payments/payment-methods",
  "/stores/[storeId]/settings/checkout": "/settings/checkout",
  "/stores/[storeId]/settings/protection": "/orders/order-protection",
  "/stores/[storeId]/settings/notifications": "/settings/phone-alerts",
  "/stores/[storeId]/settings/staff": "/settings/staff",
  // A store shared with the user opens here (F-09c).
  "/stores/[storeId]/team-access": "/settings/staff#if-someone-added-you",
  "/stores/[storeId]/settings/connect-ai": "/connect/ai-assistants",
  "/stores/[storeId]/settings/api-keys": "/developers/keys",
  "/stores/[storeId]/settings/trash": "/products/trash",
  "/settings/account/delete": "/settings/delete-account",
  "/help": "/settings/help-and-ideas",
  "/roadmap": "/settings/help-and-ideas#suggest-a-feature",
  "/earn": "/settings/affiliate-program",
  "/freelancers": "/marketing/freelancers",
  "/freelancers/[freelancerId]": "/marketing/freelancers",
  "/freelancers/services/[serviceId]": "/marketing/freelancers",
  // Old address (redirects to /freelancers); kept while the redirect page exists.
  "/media-buyers": "/marketing/freelancers",

  // Content: pages, blog, forms, media and search.
  "/stores/[storeId]/website/pages": "/design/header-and-footer",
  "/stores/[storeId]/website/forms": "/content/forms",
  "/stores/[storeId]/website/media": "/content/media-library",
  // Old addresses of Social links and SEO (redirect to settings/social and settings/seo).
  "/stores/[storeId]/website/social": "/content/social-links",
  "/stores/[storeId]/website/blog": "/content/blog-posts",
  "/stores/[storeId]/website/blog/categories": "/content/blog-categories",
  "/stores/[storeId]/website/seo": "/content/seo",

  // Marketing tools. Under the store since F-145d (listed first, so Mate's "Open the page" opens
  // the store's page); the old addresses are kept while their redirect pages exist.
  "/stores/[storeId]/coupons": "/marketing/coupons",
  "/stores/[storeId]/marketing/discounts": "/marketing/automatic-discounts",
  "/stores/[storeId]/subscribers": "/marketing/subscribers",
  "/stores/[storeId]/marketing/emails": "/marketing/email-campaigns",
  "/stores/[storeId]/marketing/catalog": "/marketing/shareable-catalog",
  "/coupons": "/marketing/coupons",
  "/marketing/discounts": "/marketing/automatic-discounts",
  "/marketing/subscribers": "/marketing/subscribers",
  "/marketing/emails": "/marketing/email-campaigns",
  "/marketing/catalog": "/marketing/shareable-catalog",
  // Old addresses (redirect to marketing/tools); kept while the redirect pages exist.
  "/stores/[storeId]/offers": "/marketing/offers-and-coupons",
  "/stores/[storeId]/apps/downsell": "/marketing/downsell",
  "/stores/[storeId]/apps/cross-sell": "/marketing/cross-sell",
  "/stores/[storeId]/apps/sales-popup": "/marketing/sales-popup",
  "/stores/[storeId]/settings/sales-popup": "/marketing/sales-popup",

  // Tracking tools: old addresses (redirect to marketing/tracking).
  "/stores/[storeId]/settings/tracking": "/connect/tracking",
  "/stores/[storeId]/tracking/pixels": "/connect/tracking",
  "/stores/[storeId]/tracking/google-analytics": "/connect/tracking",
  "/stores/[storeId]/tracking/search-console": "/marketing/google-search-console",

  // The App Center, then one line per live app. An app explained on another page points there.
  "/stores/[storeId]/apps": "/apps/overview",
  "app:size_chart": "/apps/size-chart",
  "app:qr_codes": "/apps/qr-codes",
  "app:remove_branding": "/apps/remove-tallaby-badge",
  "app:shoppable_gallery": "/apps/shoppable-photo",
  "app:top_loader": "/apps/top-loader",
  "app:whatsapp_button": "/apps/whatsapp-button",
  "app:trust_badges": "/apps/trust-badges",
  "app:countdown_bar": "/apps/countdown-bar",
  "app:price_rounding": "/apps/round-prices",
  "app:customer_notifications": "/apps/order-notifications",
  "app:whatsapp": "/apps/whatsapp-order-notifications",
  "app:store_app": "/settings/store-app",
  "app:languages": "/design/languages",
  "app:downsell": "/marketing/downsell",
  "app:cross_sell": "/marketing/cross-sell",
  "app:sales_popup": "/marketing/sales-popup",
  "app:coupons": "/marketing/coupons",
  "app:automatic_discounts": "/marketing/automatic-discounts",
  "app:quantity_offers": "/marketing/quantity-offers",
  "app:bundles": "/marketing/product-bundles",
  "app:email_campaigns": "/marketing/email-campaigns",
  "app:catalog_share": "/marketing/shareable-catalog",
  "app:min_order": "/marketing/free-shipping-and-minimum-order#set-a-minimum-order",
  "app:order_protection": "/orders/order-protection",
  "app:missed_orders": "/orders/missed-orders",
  // Not live yet (F-158): the closest page until they get their own.
  "app:cart_reminders_whatsapp": "/orders/missed-orders",
  "app:cart_reminders_email": "/orders/missed-orders",
  "app:customers": "/orders/customers",
  "app:inventory": "/products/inventory",
  "app:cod_deposit": "/orders/deposit",
  "app:reviews": "/products/reviews",
  "app:tallaby_souq": "/settings/tallaby-souq",
  "app:custom_domain": "/start/custom-domain",
  "app:customer_requirements": "/products/customer-requirements",
  "app:newsletter_subscribers": "/marketing/subscribers",
  "app:forms": "/content/forms",
  "app:blog": "/content/blog-posts",
  "app:checkout_form": "/settings/checkout",
  "app:store_seo": "/content/seo",
  "app:free_shipping": "/marketing/free-shipping-and-minimum-order#make-delivery-free",
  "app:delivery_rules": "/orders/shipping-rules",
  "app:own_riders": "/orders/riders",
  "app:pre_order": "/products/pre-order",
  "app:digital_products": "/products/digital-products",
  "app:staff": "/settings/staff",
  "app:phone_alerts": "/settings/phone-alerts",
  "app:store_visits": "/start/dashboard-tour#reports",
  "app:product_import": "/products/import-products#upload-a-file",
  "app:meta_pixel": "/connect/tracking",
  "app:meta_capi": "/connect/tracking#more-for-meta",
  "app:tiktok_pixel": "/connect/tracking",
  "app:snapchat_pixel": "/connect/tracking",
  "app:google_analytics": "/connect/tracking",
  "app:google_tag_manager": "/connect/tracking#google-tag-manager",
  "app:google_search_console": "/marketing/google-search-console",
  "app:product_feeds": "/connect/product-feeds",
  "app:bosta": "/orders/bosta",
  "app:shipblu": "/orders/shipblu",
  "app:wassalha": "/orders/egypt-post",
  "app:tallaby_pay": "/payments/tallaby-pay",
  "app:paymob": "/payments/card-gateways",
  "app:kashier": "/payments/card-gateways",
  "app:easykash": "/payments/card-gateways#connect-easykash",
  "app:xpay": "/payments/card-gateways#connect-another-gateway",
  "app:paytabs": "/payments/card-gateways#connect-another-gateway",
  "app:fawaterak": "/payments/card-gateways#connect-another-gateway",
  "app:myfatoorah": "/payments/card-gateways#connect-another-gateway",
  "app:opay": "/payments/card-gateways#connect-another-gateway",
  "app:label_printer": "/apps/product-labels",
  "app:seo_audit": "/apps/seo-audit",
  "app:order_rules": "/apps/order-rules",
  "app:ai_assistants": "/connect/ai-assistants",
  "app:developer_api": "/developers/overview",
  "app:google_sheets": "/connect/google-sheets",
  "app:shopify_import": "/products/import-products#move-your-products-from-another-store",
};

export type DocsPath = `/${string}/${string}`;

/** A docs page's full address. English has no language prefix, Arabic is under /ar. */
export function docsUrl(path: DocsPath, locale: string): string {
  return `${docsOrigin()}${locale === "ar" ? "/ar" : ""}${path}`;
}
