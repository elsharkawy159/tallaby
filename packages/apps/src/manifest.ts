import { z } from "zod";

/**
 * The App Center manifest format (ROADMAP.md F-93, docs/apps-platform.md).
 * One manifest per app or integration, in `./manifests/<id>.ts`. Pure data:
 * no secrets, no store data, no server code. Install state lives in the
 * database (`store_app_installs`, `store_integrations`, `agent_grants`), and
 * the install, secret and billing logic stays in `@workspace/lib` server code.
 */

/** Stable ids. They equal the old catalog keys and `store_integrations.provider` values, so installs keep working. */
export const APP_IDS = [
  "ai_assistants",
  "developer_api",
  "size_chart",
  "qr_codes",
  "cross_sell",
  "sales_popup",
  "downsell",
  "price_rounding",
  "coupons",
  "automatic_discounts",
  "quantity_offers",
  "bundles",
  "email_campaigns",
  "catalog_share",
  "order_protection",
  "missed_orders",
  "store_app",
  "languages",
  "shoppable_gallery",
  "top_loader",
  "whatsapp_button",
  "tallaby_chat",
  "min_order",
  "meta_pixel",
  "google_analytics",
  "google_tag_manager",
  "meta_capi",
  "tiktok_pixel",
  "snapchat_pixel",
  "product_feeds",
  "google_search_console",
  "bosta",
  "shipblu",
  "wassalha",
  "mylerz",
  "jt_express",
  "aramex",
  "paymob",
  "kashier",
  "easykash",
  "paytabs",
  "xpay",
  "fawaterak",
  "myfatoorah",
  "opay",
  "moyasar",
  "paylink",
  "tabby",
  "paypal",
  "tallaby_pay",
  "google_sheets",
  "shopify_import",
  "customer_notifications",
  "whatsapp",
  "sms",
  "remove_branding",
  "customers",
  "inventory",
  "cod_deposit",
  "reviews",
  "tallaby_souq",
  "custom_domain",
  "customer_requirements",
  "newsletter_subscribers",
  "forms",
  "blog",
  "checkout_form",
  "store_seo",
  "free_shipping",
  "delivery_rules",
  "own_riders",
  "pre_order",
  "digital_products",
  "staff",
  "phone_alerts",
  "store_visits",
  "product_import",
  "trust_badges",
  "countdown_bar",
  "cart_reminders_whatsapp",
  "cart_reminders_email",
  "label_printer",
  "seo_audit",
  "order_rules",
] as const;
export type AppId = (typeof APP_IDS)[number];

/** `app`: built by Tallaby, runs inside Tallaby. `integration`: connects the store to another company's service. */
export const APP_KINDS = ["app", "integration"] as const;
export type AppKind = (typeof APP_KINDS)[number];

/** The App Center's categories, in display order (the old catalog's groups). */
export const APP_CATEGORIES = ["ai", "storefront", "marketing", "orders", "tracking", "shipping", "payments", "data", "messaging"] as const;
export type AppCategory = (typeof APP_CATEGORIES)[number];

/** How the app works, shown as a tag on its card (the old catalog's `kind`). */
export const APP_MECHANISMS = [
  "script",
  "server",
  "import",
  "account",
  "carrier",
  "sheet",
  "gateway",
  "agent",
  "notifications",
  "widget",
  "feed",
] as const;
export type AppMechanism = (typeof APP_MECHANISMS)[number];

export const APP_STATUSES = ["live", "beta", "coming_soon"] as const;
export type AppStatus = (typeof APP_STATUSES)[number];

/**
 * - `toggle`: one click installs it through the install engine (`store_app_installs`; a paid app is charged).
 * - `connect`: the seller connects an account or pastes an id or key (`store_integrations`, `agent_grants`).
 * - `request`: not open yet; the seller asks for it (`store_app_requests`, F-62).
 * - `builtin`: comes with every store, nothing to install.
 */
export const APP_INSTALL_MODES = ["toggle", "connect", "request", "builtin"] as const;
export type AppInstallMode = (typeof APP_INSTALL_MODES)[number];

/**
 * Which settings screen the dashboard renders at `/stores/:storeId/apps/:slug/settings`.
 * The dashboard maps every key to an existing component (`settings-registry.client.tsx`);
 * the map is typed `Record<AppSettingsRoute, …>`, so a new key does not compile until it has one.
 */
export const APP_SETTINGS_ROUTES = [
  "identifier",
  "meta_capi",
  "google_sheets",
  "shopify_import",
  "bosta",
  "shipblu",
  "wassalha",
  "gateway",
  "size_chart",
  "qr_codes",
  "ai_assistants",
  "developer_api",
  "product_feeds",
  "google_search_console",
  "whatsapp",
  "order_emails",
  // Both cart reminder apps share one screen (F-158).
  "cart_reminders",
  "cross_sell",
  "sales_popup",
  "downsell",
  "price_rounding",
  "top_loader",
  "whatsapp_button",
  "tallaby_chat",
  "trust_badges",
  "countdown_bar",
  "label_printer",
  "seo_audit",
  "order_rules",
  // A feature that has its own dashboard page: the app screen says where it is and opens it (`opens`).
  "feature_page",
] as const;
export type AppSettingsRoute = (typeof APP_SETTINGS_ROUTES)[number];

/**
 * Existing dashboard pages a `feature_page` app opens (owner, 2026-11-27: features
 * we already have show up in the App Center too, so sellers find them there).
 * Keys only: the dashboard maps each to its store-scoped path.
 */
export const APP_FEATURE_PAGES = [
  "coupons",
  "automatic_discounts",
  "quantity_offers",
  "bundles",
  "email_campaigns",
  "catalog_share",
  "order_protection",
  "missed_orders",
  "store_app",
  "languages",
  "shoppable_gallery",
  "min_order",
  "customers",
  "inventory",
  "cod_deposit",
  "reviews",
  "tallaby_souq",
  "custom_domain",
  "customer_requirements",
  "newsletter_subscribers",
  "forms",
  "blog",
  "checkout_form",
  "store_seo",
  "free_shipping",
  "delivery_rules",
  "own_riders",
  "pre_order",
  "digital_products",
  "staff",
  "phone_alerts",
  "store_visits",
  "product_import",
] as const;
export type AppFeaturePage = (typeof APP_FEATURE_PAGES)[number];

/** Where the app shows up or acts. Data only: nothing reads these to grant access yet. */
export const APP_SURFACES = [
  "storefront.product_page",
  "storefront.script",
  "storefront.checkout",
  "storefront.footer",
  "server.events",
  "orders",
  "orders.export",
  "shipping",
  "payments",
  "catalog.import",
  "catalog.feed",
  "customer.messages",
  "agent",
] as const;
export type AppSurface = (typeof APP_SURFACES)[number];

/**
 * The ways a payment gateway lets the store's shoppers pay, shown as logos on
 * the app's detail page. Ids only: the dashboard owns the logo files and the
 * labels (`appCenter.paymentMethod.<id>`).
 */
export const APP_PAYMENT_METHODS = [
  "card",
  "mobile_wallet",
  "cash_fawry_aman",
  "meeza",
  "nbe_installments",
  "valu",
  "aman_installments",
  "souhoola",
  "contact",
  "apple_pay",
  "tru",
  "klivvr",
  "pay_by_card",
] as const;
export type AppPaymentMethod = (typeof APP_PAYMENT_METHODS)[number];

/** Seller plans an app is available on. Listing `free` means every plan (Basic and Pro include all of Free). */
export const APP_PLANS = ["free", "basic", "pro"] as const;
export type AppPlan = (typeof APP_PLANS)[number];

/** Who builds and supports the app. Only Tallaby for now; third-party developers get their own ids later. */
export const APP_DEVELOPERS = {
  tallaby: { name: { ar: "طلبي", en: "Tallaby" }, url: "https://tallaby.com" },
} as const;
export type AppDeveloperId = keyof typeof APP_DEVELOPERS;

const localized = z.strictObject({ ar: z.string().trim().min(1), en: z.string().trim().min(1) });
export type LocalizedText = z.infer<typeof localized>;

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const cents = z.number().int().positive();
/** EGP piastres (1 EGP = 100), the price once the wallet is EGP (docs/plans/egp-pricing.md). */
const piastres = z.number().int().positive();

/**
 * Same shape as `AppPricing` in @workspace/lib/billing (US cents); the lib adapter checks they stay equal.
 * `piastres` is the EGP price, optional next to `usdCents` until the USD price goes away (task A2).
 */
export const appPricingSchema = z.discriminatedUnion("model", [
  z.strictObject({ model: z.literal("free") }),
  z.strictObject({ model: z.literal("one_time"), usdCents: cents, piastres: piastres.optional() }),
  z.strictObject({ model: z.literal("monthly"), usdCents: cents, piastres: piastres.optional() }),
  z.strictObject({ model: z.literal("per_order"), usdCents: cents, piastres: piastres.optional() }),
  z.strictObject({
    model: z.literal("usage"),
    usdCents: cents,
    piastres: piastres.optional(),
    unit: z.enum(["action", "message", "minute", "hour", "day"]),
  }),
]);
export type AppManifestPricing = z.infer<typeof appPricingSchema>;

export const appManifestSchema = z
  .strictObject({
    id: z.enum(APP_IDS),
    /** The URL segment: `/stores/:storeId/apps/:slug`. Kebab case, so the old `/apps/bosta` and `/apps/size-chart` links still resolve. */
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    kind: z.enum(APP_KINDS),
    category: z.enum(APP_CATEGORIES),
    mechanism: z.enum(APP_MECHANISMS),
    name: localized,
    /** The company behind the service (Meta, Bosta …), or Tallaby. */
    vendor: localized,
    /** One or two sentences for the card. */
    summary: localized,
    /** The detail page's paragraph. */
    description: localized,
    /** What it does on the store, a few short lines for the detail page. */
    highlights: z.array(localized).max(5),
    /** Latin names and synonyms, so an Arabic seller's Latin search still finds it. */
    keywords: z.array(z.string().min(1)).default([]),
    icon: z.strictObject({
      background: hex,
      foreground: hex,
      /** A dark tile gets a light inner ring. */
      dark: z.boolean().optional(),
      /** The brand's own square logo, a path under the dashboard's `public/` (e.g. `/app-logos/bosta.png`). */
      image: z.string().regex(/^\/[\w./-]+\.(png|svg|webp)$/).optional(),
    }),
    screenshots: z.array(z.strictObject({ src: z.string().regex(/^\/[\w./-]+\.(png|jpg|webp)$/), alt: localized })).max(8),
    pricing: appPricingSchema,
    /**
     * A free app that also sells "order status messages": US cents per order,
     * charged only for an order that got one (F-127). The seller turns the pack
     * on in the app's settings; off by default.
     */
    orderStatusUsdCents: cents.optional(),
    /** The same pack in EGP piastres per order (docs/plans/egp-pricing.md); optional next to `orderStatusUsdCents` until it goes away. */
    orderStatusPiastres: piastres.optional(),
    /** A monthly app that charges nothing while the seller's Pro plan is active (F-110, owner 2026-11-26). */
    freeWithPro: z.boolean().default(false),
    /** The other company charges its own fees on its own account (shipping, card fees). Tallaby takes nothing. */
    providerFees: z.boolean().default(false),
    plans: z.array(z.enum(APP_PLANS)).min(1),
    developer: z.enum(Object.keys(APP_DEVELOPERS) as [AppDeveloperId, ...AppDeveloperId[]]),
    status: z.enum(APP_STATUSES),
    /** Left out of the App Center list, the public catalog and apps.tallaby.com. Its data and old links stay. */
    hidden: z.boolean().default(false),
    installMode: z.enum(APP_INSTALL_MODES),
    /** Null for an app that is not built yet, or that has nothing to set (it only installs). */
    settingsRoute: z.enum(APP_SETTINGS_ROUTES).nullable(),
    /** The existing dashboard page a `feature_page` app opens; set exactly when `settingsRoute` is `feature_page`. */
    opens: z.enum(APP_FEATURE_PAGES).optional(),
    surfaces: z.array(z.enum(APP_SURFACES)),
    /** A gateway's shopper payment methods, in display order (logos on the detail page). Empty for every other app. */
    paymentMethods: z.array(z.enum(APP_PAYMENT_METHODS)).default([]),
    /** Other apps it needs first (data only). */
    requires: z.array(z.enum(APP_IDS)).default([]),
    /** Public help page on tallaby.com. */
    docsUrl: z.url({ protocol: /^https$/ }).optional(),
    /**
     * Server-side wiring, never sent by the public API. `provider` is the
     * `store_integrations.provider` the app stores its connection in.
     */
    internal: z
      .strictObject({
        provider: z.string().regex(/^[a-z_]+$/).optional(),
      })
      .default({}),
  })
  .superRefine((manifest, ctx) => {
    if (manifest.slug !== manifest.id.replaceAll("_", "-")) {
      ctx.addIssue({ code: "custom", path: ["slug"], message: "slug must be the id in kebab case" });
    }
    if (manifest.status === "coming_soon" && manifest.installMode !== "request" && manifest.settingsRoute !== null) {
      ctx.addIssue({ code: "custom", path: ["settingsRoute"], message: "a coming-soon app has no settings yet" });
    }
    if (manifest.installMode === "request" && manifest.status === "live") {
      ctx.addIssue({ code: "custom", path: ["installMode"], message: "a live app is not requested" });
    }
    if (manifest.paymentMethods.length > 0 && manifest.mechanism !== "gateway") {
      ctx.addIssue({ code: "custom", path: ["paymentMethods"], message: "only a payment gateway lists payment methods" });
    }
    if (new Set(manifest.paymentMethods).size !== manifest.paymentMethods.length) {
      ctx.addIssue({ code: "custom", path: ["paymentMethods"], message: "payment methods must not repeat" });
    }
    if (manifest.orderStatusUsdCents !== undefined && manifest.pricing.model !== "free") {
      ctx.addIssue({ code: "custom", path: ["orderStatusUsdCents"], message: "only a free app sells the order status pack" });
    }
    if (manifest.orderStatusPiastres !== undefined && manifest.pricing.model !== "free") {
      ctx.addIssue({ code: "custom", path: ["orderStatusPiastres"], message: "only a free app sells the order status pack" });
    }
    if ((manifest.orderStatusPiastres !== undefined) !== (manifest.orderStatusUsdCents !== undefined)) {
      ctx.addIssue({ code: "custom", path: ["orderStatusPiastres"], message: "the order status pack has a USD and an EGP price, or neither" });
    }
    if (manifest.freeWithPro && manifest.pricing.model !== "monthly") {
      ctx.addIssue({ code: "custom", path: ["freeWithPro"], message: "only a monthly app can be free with Pro" });
    }
    if ((manifest.settingsRoute === "feature_page") !== (manifest.opens !== undefined)) {
      ctx.addIssue({ code: "custom", path: ["opens"], message: "a feature_page app names the page it opens, and only it does" });
    }
    if (manifest.requires.includes(manifest.id)) {
      ctx.addIssue({ code: "custom", path: ["requires"], message: "an app cannot require itself" });
    }
  });

/** What a manifest file declares (defaults optional). */
export type AppManifestInput = z.input<typeof appManifestSchema> & { id: AppId };
/** A validated manifest. */
export type AppManifest = z.output<typeof appManifestSchema> & { id: AppId };

/**
 * Declares one app. Typed only: validation runs once in `registry.ts` (and the
 * tests), so a bad manifest fails at import, never in a seller's request.
 */
export function defineApp<const T extends AppManifestInput>(manifest: T): T {
  return manifest;
}
