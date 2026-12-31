import { describe, expect, it } from "vitest";
import { getApp } from "@workspace/apps";
import { INTEGRATION_PROVIDERS, isSupplierProvider } from "./registry";
import { CART_REMINDER_APPS, CART_REMINDER_PRICE_PIASTRES, cartReminderChannelOf } from "../cart-reminders/cart-reminders.lib";
import { isPaidAppPricing, isValidAppPricing } from "../billing/app-pricing.lib";
import {
  STORE_APPS,
  STORE_APP_GROUPS,
  getStoreApp,
  isStoreAppDefaultInstalled,
  isStoreAppFreeWithPro,
  isStoreAppLive,
  storeAppHref,
  storeAppPricing,
  storeAppSettingsHref,
  storeAppsInGroup,
} from "./catalog";

const FREE = { model: "free" } as const;
const PER_MESSAGE = { model: "usage", usdCents: 12, piastres: 600, unit: "message" } as const;

describe("store apps catalog", () => {
  it("lists every integration provider exactly once, with unique keys (a supplier gets its app with its adapter, F-99 stage 2)", () => {
    const providers = STORE_APPS.flatMap((app) => ("provider" in app ? [app.provider] : []));
    const listed = INTEGRATION_PROVIDERS.filter((provider) => !isSupplierProvider(provider));
    expect([...providers].sort()).toEqual([...listed].sort());
    expect(new Set(STORE_APPS.map((a) => a.key)).size).toBe(STORE_APPS.length);
  });

  it("agrees with each manifest's status and install mode (F-93)", () => {
    for (const app of STORE_APPS) {
      const manifest = getApp(app.key)!;
      expect(isStoreAppLive(app), app.key).toBe(manifest.status === "live");
      expect(isStoreAppDefaultInstalled(app), app.key).toBe(manifest.installMode === "builtin");
      expect(app.provider ?? null, app.key).toBe(manifest.internal.provider ?? null);
    }
  });

  it("puts every app in a known group", () => {
    for (const app of STORE_APPS) expect(STORE_APP_GROUPS).toContain(app.group);
  });

  it("is live only for available providers; catalog-only entries are soon", () => {
    expect(isStoreAppLive(getStoreApp("bosta")!)).toBe(true);
    expect(isStoreAppLive(getStoreApp("wassalha")!)).toBe(true);
    expect(isStoreAppLive(getStoreApp("tiktok_pixel")!)).toBe(true);
    expect(isStoreAppLive(getStoreApp("snapchat_pixel")!)).toBe(true);
    expect(isStoreAppLive(getStoreApp("tallaby_pay")!)).toBe(true);
    for (const key of ["mylerz", "jt_express", "aramex", "moyasar", "paylink", "tabby", "paypal"]) {
      expect(isStoreAppLive(getStoreApp(key)!), key).toBe(false);
    }
  });

  it("groups carriers and gateways for the Shipping and Payment methods pages", () => {
    expect(storeAppsInGroup("shipping").map((a) => a.key)).toEqual(["bosta", "shipblu", "wassalha", "mylerz", "jt_express", "aramex"]);
    // Tallaby Pay first among the payment gateways (owner, 2026-11-18; F-100b).
    expect(storeAppsInGroup("payments").map((a) => a.key)).toEqual(["tallaby_pay", "paymob", "kashier", "easykash", "xpay", "paytabs", "fawaterak", "myfatoorah", "opay", "moyasar", "paylink", "tabby", "paypal"]);
  });

  it("links every app to its App Center page, and built ones to their settings (F-93)", () => {
    expect(storeAppHref("s1", getStoreApp("bosta")!)).toBe("/stores/s1/apps/bosta");
    expect(storeAppHref("s1", getStoreApp("meta_pixel")!)).toBe("/stores/s1/apps/meta-pixel");
    expect(storeAppSettingsHref("s1", getStoreApp("bosta")!)).toBe("/stores/s1/apps/bosta/settings");
    expect(storeAppSettingsHref("s1", getStoreApp("paymob")!)).toBe("/stores/s1/apps/paymob/settings");
    expect(storeAppSettingsHref("s1", getStoreApp("tallaby_pay")!)).toBe("/stores/s1/apps/tallaby-pay/settings");
    expect(storeAppSettingsHref("s1", getStoreApp("ai_assistants")!)).toBe("/stores/s1/apps/ai-assistants/settings");
    expect(storeAppSettingsHref("s1", getStoreApp("mylerz")!)).toBeNull();
    expect(storeAppSettingsHref("s1", getStoreApp("customer_notifications")!)).toBe("/stores/s1/apps/customer-notifications/settings");
    expect(storeAppSettingsHref("s1", getStoreApp("remove_branding")!)).toBeNull();
  });

  it("keeps the entries the install engine and the old pages read, as before the registry (F-93)", () => {
    // The catalog as it was in packages/lib before @workspace/apps, plus Product feeds (F-11b, now an app), Google Search Console (moved out of Website › SEO), EasyKash (F-98)
    // and Tallaby Pay (F-100b: live, with its own provider, moved first among the payment gateways).
    const before = [
      { key: "ai_assistants", group: "ai", kind: "agent", live: true, pricing: FREE, defaultInstalled: true },
      // F-17d: API keys and webhooks of one store.
      { key: "developer_api", group: "ai", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      // F-206b: hidden, for the pilot stores.
      { key: "tallaby_chat", group: "ai", kind: "widget", live: true, pricing: FREE },
      { key: "size_chart", group: "storefront", kind: "widget", live: true, pricing: FREE },
      { key: "qr_codes", group: "storefront", kind: "widget", live: true, pricing: FREE, defaultInstalled: true },
      { key: "remove_branding", group: "storefront", kind: "widget", live: true, pricing: { model: "monthly", usdCents: 100, piastres: 5000 }, freeWithPro: true },
      { key: "store_app", group: "storefront", kind: "widget", live: true, pricing: FREE, defaultInstalled: true },
      { key: "languages", group: "storefront", kind: "widget", live: true, pricing: FREE, defaultInstalled: true },
      // More features with their own pages, listed as apps too (owner, 2026-12-13).
      { key: "custom_domain", group: "storefront", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "customer_requirements", group: "storefront", kind: "widget", live: true, pricing: FREE, defaultInstalled: true },
      { key: "shoppable_gallery", group: "storefront", kind: "widget", live: true, pricing: FREE, defaultInstalled: true },
      // Top loader (owner, 2026-11-27): the storefront's loading bar, on for every store.
      { key: "top_loader", group: "storefront", kind: "widget", live: true, pricing: FREE, defaultInstalled: true },
      // WhatsApp button (owner, 2026-11-27): a floating chat button; the seller installs it.
      { key: "whatsapp_button", group: "storefront", kind: "widget", live: true, pricing: FREE },
      { key: "trust_badges", group: "storefront", kind: "widget", live: true, pricing: FREE },
      { key: "forms", group: "storefront", kind: "widget", live: true, pricing: FREE, defaultInstalled: true },
      { key: "blog", group: "storefront", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "checkout_form", group: "storefront", kind: "widget", live: true, pricing: FREE, defaultInstalled: true },
      { key: "store_seo", group: "storefront", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "digital_products", group: "storefront", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      // Marketing tools (owner, 2026-11-27): Downsell installs; Cross-selling and Sales pop-up come with every store.
      { key: "downsell", group: "marketing", kind: "widget", live: true, pricing: FREE },
      { key: "cross_sell", group: "marketing", kind: "widget", live: true, pricing: FREE, defaultInstalled: true },
      { key: "sales_popup", group: "marketing", kind: "widget", live: true, pricing: FREE, defaultInstalled: true },
      { key: "countdown_bar", group: "marketing", kind: "widget", live: true, pricing: FREE },
      // Round prices left Store settings › General; the rest keep their own pages and are listed here too (owner, 2026-11-27).
      { key: "price_rounding", group: "marketing", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "coupons", group: "marketing", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "automatic_discounts", group: "marketing", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "quantity_offers", group: "marketing", kind: "widget", live: true, pricing: FREE, defaultInstalled: true },
      { key: "bundles", group: "marketing", kind: "widget", live: true, pricing: FREE, defaultInstalled: true },
      // Paid cart reminders (F-158): dark until their Admin switches are on.
      { key: "cart_reminders_whatsapp", group: "marketing", kind: "notifications", live: true, pricing: PER_MESSAGE },
      { key: "cart_reminders_email", group: "marketing", kind: "notifications", live: true, pricing: PER_MESSAGE },
      { key: "email_campaigns", group: "marketing", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "newsletter_subscribers", group: "marketing", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "reviews", group: "marketing", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "tallaby_souq", group: "marketing", kind: "feed", live: true, pricing: FREE, defaultInstalled: true },
      { key: "catalog_share", group: "marketing", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "free_shipping", group: "marketing", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "order_protection", group: "orders", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "missed_orders", group: "orders", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "min_order", group: "orders", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "customers", group: "orders", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "inventory", group: "orders", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "cod_deposit", group: "orders", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "delivery_rules", group: "orders", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "pre_order", group: "orders", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "staff", group: "orders", kind: "account", live: true, pricing: FREE, defaultInstalled: true },
      { key: "phone_alerts", group: "orders", kind: "notifications", live: true, pricing: FREE, defaultInstalled: true },
      { key: "own_riders", group: "orders", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "label_printer", group: "orders", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "seo_audit", group: "marketing", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "order_rules", group: "orders", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "meta_pixel", group: "tracking", kind: "script", provider: "meta_pixel", pricing: FREE },
      { key: "google_analytics", group: "tracking", kind: "script", provider: "google_analytics", pricing: FREE },
      { key: "google_tag_manager", group: "tracking", kind: "script", provider: "google_tag_manager", pricing: FREE },
      { key: "meta_capi", group: "tracking", kind: "server", provider: "meta_capi", pricing: FREE },
      { key: "tiktok_pixel", group: "tracking", kind: "script", provider: "tiktok_pixel", pricing: FREE },
      { key: "snapchat_pixel", group: "tracking", kind: "script", provider: "snapchat_pixel", pricing: FREE },
      { key: "product_feeds", group: "tracking", kind: "feed", live: true, pricing: FREE, defaultInstalled: true },
      { key: "google_search_console", group: "tracking", kind: "script", live: true, pricing: FREE, defaultInstalled: true },
      { key: "store_visits", group: "tracking", kind: "server", live: true, pricing: FREE, defaultInstalled: true },
      { key: "bosta", group: "shipping", kind: "carrier", provider: "bosta", pricing: FREE },
      // F-210.
      { key: "shipblu", group: "shipping", kind: "carrier", provider: "shipblu", pricing: FREE },
      { key: "wassalha", group: "shipping", kind: "sheet", provider: "wassalha", pricing: FREE },
      { key: "mylerz", group: "shipping", kind: "carrier", pricing: FREE },
      { key: "jt_express", group: "shipping", kind: "carrier", pricing: FREE },
      { key: "aramex", group: "shipping", kind: "carrier", pricing: FREE },
      { key: "tallaby_pay", group: "payments", kind: "gateway", provider: "tallaby_pay", pricing: FREE },
      { key: "paymob", group: "payments", kind: "gateway", provider: "paymob", pricing: FREE },
      { key: "kashier", group: "payments", kind: "gateway", provider: "kashier", pricing: FREE },
      { key: "easykash", group: "payments", kind: "gateway", provider: "easykash", pricing: FREE },
      // F-209.
      { key: "xpay", group: "payments", kind: "gateway", provider: "xpay", pricing: FREE },
      { key: "paytabs", group: "payments", kind: "gateway", provider: "paytabs", pricing: FREE },
      { key: "fawaterak", group: "payments", kind: "gateway", provider: "fawaterak", pricing: FREE },
      { key: "myfatoorah", group: "payments", kind: "gateway", provider: "myfatoorah", pricing: FREE },
      { key: "opay", group: "payments", kind: "gateway", provider: "opay", pricing: FREE },
      { key: "moyasar", group: "payments", kind: "gateway", pricing: FREE },
      { key: "paylink", group: "payments", kind: "gateway", pricing: FREE },
      { key: "tabby", group: "payments", kind: "gateway", pricing: FREE },
      { key: "paypal", group: "payments", kind: "gateway", pricing: FREE },
      { key: "google_sheets", group: "data", kind: "account", provider: "google_sheets", pricing: FREE },
      { key: "shopify_import", group: "data", kind: "import", provider: "shopify_import", pricing: FREE },
      { key: "product_import", group: "data", kind: "import", live: true, pricing: FREE, defaultInstalled: true },
      { key: "customer_notifications", group: "messaging", kind: "notifications", live: true, pricing: FREE, orderStatusUsdCents: 1 },
      // F-109, F-127: on/off lives in store_whatsapp_settings; both order message apps sell a status pack.
      { key: "whatsapp", group: "messaging", kind: "notifications", live: true, pricing: FREE, orderStatusUsdCents: 5 },
      { key: "sms", group: "messaging", kind: "notifications", requestable: true, pricing: FREE },
    ];
    expect(STORE_APPS.map(({ slug: _slug, ...rest }) => rest)).toEqual(before);
  });

  it("has only Remove Tallaby badge and the cart reminders as paid apps, and every price is valid (F-47, F-110, F-127, F-158)", () => {
    for (const app of STORE_APPS) {
      expect(isValidAppPricing(storeAppPricing(app)), app.key).toBe(true);
      expect(isPaidAppPricing(storeAppPricing(app)), app.key).toBe(app.key === "remove_branding" || cartReminderChannelOf(app.key) !== null);
      expect(isStoreAppFreeWithPro(app), app.key).toBe(app.key === "remove_branding");
    }
    for (const key of Object.values(CART_REMINDER_APPS)) {
      expect(storeAppPricing(getStoreApp(key)!), key).toMatchObject({ model: "usage", piastres: CART_REMINDER_PRICE_PIASTRES, unit: "message" });
    }
    expect(storeAppPricing(getStoreApp("remove_branding")!)).toEqual({ model: "monthly", usdCents: 100, piastres: 5000 });
  });

  it("lists the built-in apps, and every built-in app is live", () => {
    const defaults = STORE_APPS.filter(isStoreAppDefaultInstalled);
    expect(defaults.map((a) => a.key)).toEqual([
      "ai_assistants",
      "developer_api",
      "qr_codes",
      "store_app",
      "languages",
      "custom_domain",
      "customer_requirements",
      "shoppable_gallery",
      "top_loader",
      "forms",
      "blog",
      "checkout_form",
      "store_seo",
      "digital_products",
      "cross_sell",
      "sales_popup",
      "price_rounding",
      "coupons",
      "automatic_discounts",
      "quantity_offers",
      "bundles",
      "email_campaigns",
      "newsletter_subscribers",
      "reviews",
      "tallaby_souq",
      "catalog_share",
      "free_shipping",
      "order_protection",
      "missed_orders",
      "min_order",
      "customers",
      "inventory",
      "cod_deposit",
      "delivery_rules",
      "pre_order",
      "staff",
      "phone_alerts",
      "own_riders",
      "label_printer",
      "seo_audit",
      "order_rules",
      "product_feeds",
      "google_search_console",
      "store_visits",
      "product_import",
    ]);
    for (const app of defaults) expect(isStoreAppLive(app), app.key).toBe(true);
  });

  it("shows the AI assistants app as live without an integration row (F-29)", () => {
    const app = getStoreApp("ai_assistants")!;
    expect(isStoreAppLive(app)).toBe(true);
    expect("provider" in app).toBe(false);
    expect(storeAppsInGroup("ai").map((a) => a.key)).toEqual(["ai_assistants", "developer_api", "tallaby_chat"]);
  });

  it("lists the Size chart app as a free, live storefront app with its own page (F-92)", () => {
    const app = getStoreApp("size_chart")!;
    expect(isStoreAppLive(app)).toBe(true);
    expect(isStoreAppDefaultInstalled(app)).toBe(false);
    expect(storeAppPricing(app)).toEqual({ model: "free" });
    expect(storeAppHref("s1", app)).toBe("/stores/s1/apps/size-chart");
    expect(storeAppSettingsHref("s1", app)).toBe("/stores/s1/apps/size-chart/settings");
    expect(storeAppsInGroup("storefront").map((a) => a.key)).toEqual(["size_chart", "qr_codes", "remove_branding", "store_app", "languages", "custom_domain", "customer_requirements", "shoppable_gallery", "top_loader", "whatsapp_button", "trust_badges", "forms", "blog", "checkout_form", "store_seo", "digital_products"]);
  });

  it("lists Downsell, Cross-selling and Sales pop-up as free Marketing tools with their own pages (owner, 2026-11-27)", () => {
    expect(storeAppsInGroup("marketing").map((a) => a.key).slice(0, 3)).toEqual(["downsell", "cross_sell", "sales_popup"]);
    for (const key of ["downsell", "cross_sell", "sales_popup"]) {
      const app = getStoreApp(key)!;
      expect(isStoreAppLive(app), key).toBe(true);
      expect(storeAppPricing(app), key).toEqual({ model: "free" });
      expect(storeAppSettingsHref("s1", app), key).toBe(`/stores/s1/apps/${app.slug}/settings`);
    }
    expect(isStoreAppDefaultInstalled(getStoreApp("downsell")!)).toBe(false);
  });
});
