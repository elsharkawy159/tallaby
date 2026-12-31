import type { ReactNode } from "react";
import { getLocale } from "next-intl/server";
import { appPaths, builtInArea, type AppManifest, type AppSettingsRoute } from "@workspace/apps";
import { asc, db, sellerProductCategories } from "@workspace/db";
import { DEFAULT_CURRENCY, currencyLabelText, parseStoreCurrency } from "@workspace/lib";
import { loadOrderLock } from "@/lib/auth/require-seller.server";
import { isIntegrationProvider } from "@workspace/lib/integrations";
import { cartReminderChannelOf } from "@workspace/lib/cart-reminders";
import { CART_REMINDER_RESULTS_DAYS, getCartReminderResults, getCartReminderSettings } from "@workspace/lib/cart-reminders/server";
import { canUseGoogleSheets, getBostaOverview, getShipbluOverview, getWassalhaOverview, type StoreIntegrationSummary } from "@workspace/lib/integrations/server";
import { easykashCallbackUrl } from "@workspace/lib/payments/store-gateways";
import { getStoreGatewayOverview } from "@workspace/lib/payments/store-gateways/server";
import { TALLABY_PAY_DEFAULT_SETTINGS } from "@workspace/lib/tallaby-pay";
import { SIZE_CHART_APP, listStoreSizeCharts } from "@workspace/lib/size-charts/server";
import { DOWNSELL_APP } from "@workspace/lib/downsell";
import { listStoreDownsells } from "@workspace/lib/downsell/server";
import { listUsableStoreCoupons } from "@workspace/lib/orders/usable-coupons/server";
import { parseStoreSalesPopup } from "@workspace/lib/stores/sales-popup";
import { WHATSAPP_BUTTON_APP, parseStoreWhatsAppButton } from "@workspace/lib/stores/whatsapp-button";
import { formatPhone } from "@workspace/store-sections/social";
import { readPriceRoundingSetting } from "@workspace/lib/products/price-rounding";
import { storeUrl } from "@workspace/lib/storefront";
import { getStoreOrderEmails } from "@workspace/lib/order-messages/server";
import { getStoreWhatsAppOverview, listStoreWhatsAppMessages } from "@workspace/lib/whatsapp/store/server";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import { parseStoreSeo } from "@workspace/lib/stores";
import { taxonomyInStore } from "@workspace/lib/stores/scope/server";
import type { StaffPermission } from "@workspace/lib/staff";
import type { StoreRow } from "@workspace/lib/stores/server";
import { getAllCategories } from "@/actions/categories";
import { filterCategoryTreeByKind } from "@workspace/lib/products/category-kind"; // F-108e
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { StoreGatewaysCard } from "../../settings/payments/gateways.client";
import { StoreSalesPopupSettings } from "../../settings/sales-popup/sales-popup.client";
import type { AppCenterStoreState } from "../app-center.lib";
import { trackingHref } from "../app-home.lib";
import type { AppCategoryOption } from "../apps.types";
import { labelStoreCategories } from "@/lib/stores/category-labels.lib";
import { ProductFeeds } from "../product-feeds.client";
import { storeFeedUrls } from "../product-feeds.lib";
import { SearchConsoleApp } from "../search-console.client";
import { searchConsoleUrls } from "../search-console.lib";
import { BostaApp } from "./bosta/bosta.client";
import { CartRemindersApp } from "./cart-reminders/cart-reminders.client";
import { CrossSellApp } from "./cross-sell/cross-sell.client";
import { DownsellApp } from "./downsell/downsell.client";
import { IntegrationSettings } from "./integration-settings.client";
import { PriceRoundingApp } from "./price-rounding/price-rounding.client";
import { StoreQrCodesScreen } from "./qr-codes/qr-codes.data";
import { LabelPrinterApp } from "./label-printer/label-printer.client";
import { readOrderRules } from "@/lib/order-rules/order-rules.lib";
import { OrderRulesApp } from "./order-rules/order-rules.client";
import { SeoAuditScreen } from "./seo-audit/seo-audit.data";
import { SizeChartApp } from "./size-chart/size-chart.client";
import { COUNTDOWN_BAR_APP, parseStoreCountdownBar } from "@workspace/lib/stores/countdown-bar";
import { TRUST_BADGES_APP, parseStoreTrustBadges } from "@workspace/lib/stores/trust-badges";
import { CountdownBarApp } from "./countdown-bar/countdown-bar.client";
import { TrustBadgesApp } from "./trust-badges/trust-badges.client";
import { readStoreBrandColor } from "../../website/design/top-loader.query";
import { ShipbluApp } from "./shipblu/shipblu.client";
import { WassalhaApp } from "./wassalha/wassalha.client";
import { OrderEmailsApp } from "./order-messages/order-emails.client";
import { TallabyChatScreen } from "./tallaby-chat/tallaby-chat.data";
import { WhatsAppApp } from "./whatsapp/whatsapp.client";
import { WhatsAppButtonApp } from "./whatsapp-button/whatsapp-button.client";
import { staffMayConnectProvider } from "../app-staff.lib";

/**
 * Every `settingsRoute` key of the registry (@workspace/apps) mapped to the
 * EXISTING settings screen it renders (ROADMAP.md F-93), in the App Center or, for a
 * built-in feature, on its own page in the dashboard (F-193, app-home.lib.ts). Typed `Record<AppSettingsRoute, …>`: a new key in the
 * registry does not compile until it has a screen here. Each loader reads
 * only the checked store (`ctx.store`, from loadAppCenterPage, rule 5): the
 * owner's, or one shared with a manager, who never reaches an owner-only or
 * paid app's screen (app-staff.lib.ts, the settings page 404s it).
 */

export type AppSettingsContext = {
  store: StoreRow;
  manifest: AppManifest;
  state: AppCenterStoreState & { summaries: StoreIntegrationSummary[] };
  readOnly: boolean;
  /** A staff member of this shared store (F-09d), not the owner. */
  staff?: boolean;
  /** What the signed-in person may do in this store. */
  permissions?: readonly StaffPermission[];
};

type CategoryNode = { id: string; name: string | null; nameAr: string | null; categories?: CategoryNode[] };

/** Flattens the admin category tree into "Parent › Child" options (P7-07 mapping). */
function categoryOptions(nodes: CategoryNode[], locale: string, prefix = ""): AppCategoryOption[] {
  return nodes.flatMap((node) => {
    const name = (locale === "ar" ? node.nameAr || node.name : node.name || node.nameAr) ?? "";
    const label = prefix ? `${prefix} › ${name}` : name;
    return [{ id: node.id, label }, ...categoryOptions(node.categories ?? [], locale, label)];
  });
}

async function integration({ store, manifest, state, readOnly, staff = false }: AppSettingsContext): Promise<ReactNode> {
  const provider = manifest.internal.provider;
  if (!provider || !isIntegrationProvider(provider)) return null;
  const needsCategories = provider === "shopify_import";
  const [customDomain, tree, locale, sheetsAllowed] = await Promise.all([
    provider === "meta_pixel" ? findActiveCustomDomainForSubdomain(store.subdomain) : Promise.resolve(null),
    needsCategories ? getAllCategories() : Promise.resolve(null),
    getLocale(),
    provider === "google_sheets" ? canUseGoogleSheets(store.sellerId, store.id) : Promise.resolve(true),
  ]);
  // F-108e: Shopify products are physical, so only physical categories are offered.
  const categories = tree?.success ? categoryOptions(filterCategoryTreeByKind(tree.data ?? [], "physical") as CategoryNode[], locale) : [];
  return (
    <IntegrationSettings
      storeId={store.id}
      provider={provider}
      summaries={state.summaries}
      store={{ hasCustomDomain: Boolean(customDomain), metaDomainToken: parseStoreSeo(store.seo).facebookDomainVerification }}
      categories={categories}
      readOnly={readOnly}
      googleSheetsEnabled={state.googleSheetsEnabled}
      canConnect={!staff || staffMayConnectProvider(provider)}
      sheetsLocked={!sheetsAllowed}
      detailHref={builtInArea(manifest.id) === "tracking" ? trackingHref(store.id) : appPaths.detail(store.id, manifest)}
    />
  );
}

/** Routes whose feature has a page of its own elsewhere (app-home.lib.ts), so no screen here. */
type RouteWithOwnPage = "ai_assistants" | "developer_api" | "top_loader" | "feature_page";
type SettingsScreenRoute = Exclude<AppSettingsRoute, RouteWithOwnPage>;

export function hasSettingsScreen(route: AppSettingsRoute): route is SettingsScreenRoute {
  return Object.hasOwn(APP_SETTINGS_SCREENS, route);
}

export const APP_SETTINGS_SCREENS: Record<SettingsScreenRoute, (ctx: AppSettingsContext) => Promise<ReactNode>> = {
  identifier: integration,
  meta_capi: integration,
  google_sheets: integration,
  shopify_import: integration,

  // BS-06: the connect wizard, or the settings once connected.
  bosta: async ({ store, readOnly }) => {
    const overview = await getBostaOverview(store.sellerId, store.id);
    return <BostaApp storeId={store.id} initial={overview} readOnly={readOnly} />;
  },

  // F-210: the API key, then how shipments are made.
  shipblu: async ({ store, readOnly }) => {
    const overview = await getShipbluOverview(store.sellerId, store.id);
    return <ShipbluApp storeId={store.id} initial={overview} readOnly={readOnly} />;
  },

  // F-12c: the account printed on the export sheet.
  wassalha: async ({ store, readOnly }) => {
    const overview = await getWassalhaOverview(store.sellerId, store.id);
    return <WassalhaApp storeId={store.id} storeName={store.name} initial={overview} readOnly={readOnly} />;
  },

  // F-39 / F-100: the same card as Store settings › Payment methods, showing only this gateway (Tallaby Pay is built in: its app page opens Payment methods, F-207).
  gateway: async ({ store, manifest, readOnly }) => {
    const [overview, feeOnDelivery] = await Promise.all([
      getStoreGatewayOverview(store.sellerId, store.id),
      isSwitchOn("fee_on_delivery"),
    ]);
    return (
      <StoreGatewaysCard
        storeId={store.id}
        initial={overview ?? { connected: null, webhooksReady: false, tallabyPay: { ...TALLABY_PAY_DEFAULT_SETTINGS } }}
        readOnly={readOnly}
        feeOnDelivery={feeOnDelivery}
        currency={parseStoreCurrency(store.settings).currency ?? DEFAULT_CURRENCY}
        only={[manifest.id]}
        // The store was loaded for the session seller, so this is their own URL (never from the client).
        easykashCallbackUrl={manifest.id === "easykash" ? easykashCallbackUrl(store.sellerId) : null}
      />
    );
  },

  // F-92: install toggle, charts, and what each applies to.
  size_chart: async ({ store, state, readOnly }) => {
    const scope = { sellerId: store.sellerId, storeId: store.id };
    const [locale, catalogSplit] = await Promise.all([getLocale(), isSwitchOn("stores_catalog_split")]);
    const [charts, categories] = await Promise.all([
      listStoreSizeCharts(scope, locale),
      db
        .select({
          id: sellerProductCategories.id,
          name: sellerProductCategories.name,
          nameAr: sellerProductCategories.nameAr,
          parentId: sellerProductCategories.parentId,
          position: sellerProductCategories.position,
        })
        .from(sellerProductCategories)
        .where(taxonomyInStore(sellerProductCategories, { ...scope, catalogSplit }))
        .orderBy(asc(sellerProductCategories.position), asc(sellerProductCategories.name))
        .limit(300),
    ]);
    return (
      <SizeChartApp
        storeId={store.id}
        installed={state.installs.some((install) => install.appKey === SIZE_CHART_APP)}
        readOnly={readOnly}
        charts={charts}
        categories={labelStoreCategories(categories, locale)}
      />
    );
  },

  // F-11b: feed addresses on the store's own address (active custom domain, else subdomain).
  product_feeds: async ({ store }) => {
    const customDomain = await findActiveCustomDomainForSubdomain(store.subdomain);
    const published = store.siteStatus === "published";
    return <ProductFeeds urls={storeFeedUrls(storeUrl(store.subdomain, customDomain), store.supportedLocales)} published={published} />;
  },
  // Moved from Website › SEO (2026-11-27): the same stores.seo.googleSiteVerification, on the store's own address.
  // Needs the seller's first top-up (F-126).
  google_search_console: async ({ store, readOnly }) => {
    const [customDomain, lock] = await Promise.all([findActiveCustomDomainForSubdomain(store.subdomain), loadOrderLock(store.sellerId)]);
    return (
      <SearchConsoleApp
        storeId={store.id}
        initial={parseStoreSeo(store.seo).googleSiteVerification}
        urls={searchConsoleUrls(storeUrl(store.subdomain, customDomain))}
        published={store.siteStatus === "published"}
        readOnly={readOnly}
        needsTopUp={!lock.activated}
      />
    );
  },
  qr_codes: async ({ store }) => <StoreQrCodesScreen store={store} />,
  // F-208: nothing is saved; the labels print from /print/labels.
  label_printer: async ({ store }) => <LabelPrinterApp storeId={store.id} currency={parseStoreCurrency(store.settings).label} />,
  // F-212: labels on matching orders; the rules live in stores.settings.orderRules.
  order_rules: async ({ store, readOnly }) => (
    <OrderRulesApp
      storeId={store.id}
      currency={currencyLabelText(parseStoreCurrency(store.settings).label, await getLocale())}
      initial={readOrderRules(store.settings)}
      readOnly={readOnly}
    />
  ),
  // F-211: read when opened; nothing is saved.
  seo_audit: async ({ store, staff = false }) => <SeoAuditScreen store={store} staff={staff} />,

  // F-206b: pilot stores only (app-center.lib.ts `isAppOpenTo`).
  tallaby_chat: (context) => TallabyChatScreen(context),

  // WhatsApp button (owner, 2026-11-27): install switch and settings in stores.settings.whatsappButton.
  whatsapp_button: async ({ store, state, readOnly }) => {
    const contact = (store.contact ?? {}) as { whatsapp?: unknown; phone?: unknown };
    const storeNumber =
      [contact.whatsapp, contact.phone].map((value) => (typeof value === "string" && value.length <= 40 ? formatPhone(value) : null)).find(Boolean) ?? null;
    return (
      <WhatsAppButtonApp
        storeId={store.id}
        installed={state.installs.some((install) => install.appKey === WHATSAPP_BUTTON_APP)}
        storeNumber={storeNumber}
        initial={parseStoreWhatsAppButton(store.settings)}
        readOnly={readOnly}
      />
    );
  },

  // F-124j, F-124k: install switch, and settings in stores.settings.trustBadges / countdownBar.
  trust_badges: async ({ store, state, readOnly }) => (
    <TrustBadgesApp
      storeId={store.id}
      installed={state.installs.some((install) => install.appKey === TRUST_BADGES_APP)}
      initial={parseStoreTrustBadges(store.settings)}
      readOnly={readOnly}
    />
  ),
  countdown_bar: async ({ store, state, readOnly }) => (
    <CountdownBarApp
      storeId={store.id}
      installed={state.installs.some((install) => install.appKey === COUNTDOWN_BAR_APP)}
      initial={parseStoreCountdownBar(store.settings)}
      brandColor={await readStoreBrandColor(store)}
      readOnly={readOnly}
    />
  ),

  // Marketing tools (owner, 2026-11-27). F-32: the store-wide switch (from Store settings › Checkout); offers stay per product.
  cross_sell: async ({ store, readOnly }) => <CrossSellApp storeId={store.id} enabled={store.crossSellEnabled} readOnly={readOnly} />,

  // F-22: the same settings as the old Store settings › Sales pop-up page (that URL redirects here).
  // F-112: the Round prices card, moved here from Store settings › General (owner, 2026-11-27).
  price_rounding: async ({ store, readOnly }) => {
    const currency = parseStoreCurrency(store.settings);
    return (
      <PriceRoundingApp
        storeId={store.id}
        money={{ currency: currency.currency, label: currency.label }}
        initial={readPriceRoundingSetting(store.settings)}
        readOnly={readOnly}
      />
    );
  },

  sales_popup: async ({ store, readOnly }) => (
    <StoreSalesPopupSettings storeId={store.id} siteUrl={storeUrl(store.subdomain, null)} initial={parseStoreSalesPopup(store.settings)} readOnly={readOnly} />
  ),

  // F-116: on/off and one offer per product. "Not available yet" while 0185 is missing.
  downsell: async ({ store, state, readOnly }) => {
    const [locale, catalogSplit] = await Promise.all([getLocale(), isSwitchOn("stores_catalog_split")]);
    const scope = { sellerId: store.sellerId, storeId: store.id, catalogSplit };
    const [list, coupons] = await Promise.all([listStoreDownsells(scope, locale), listUsableStoreCoupons(scope)]);
    return (
      <DownsellApp
        storeId={store.id}
        installed={state.installs.some((install) => install.appKey === DOWNSELL_APP)}
        readOnly={readOnly}
        list={list}
        coupons={coupons}
      />
    );
  },

  // F-127: the free order confirmation and the paid status pack, by email.
  order_emails: async ({ store, readOnly }) => (
    <OrderEmailsApp storeId={store.id} readOnly={readOnly} initial={await getStoreOrderEmails(store.sellerId, store.id)} />
  ),

  // F-109, F-127: the free confirmation and the paid status pack with previews, 30-day numbers and history. Read-only "Coming soon" while the
  // admin has WhatsApp off; every read falls back to that when 0180 is missing (shipped dark, owner 2026-11-26).
  whatsapp: async ({ store, readOnly }) => {
    const [overview, messages] = await Promise.all([
      getStoreWhatsAppOverview(store.sellerId, store.id),
      listStoreWhatsAppMessages(store.sellerId, store.id, { page: 1 }),
    ]);
    return <WhatsAppApp storeId={store.id} storeName={store.name} readOnly={readOnly} overview={overview} initialMessages={messages} />;
  },

  // F-158: both cart reminder apps. Read-only "Coming soon" while the app's Admin switch is off.
  cart_reminders: async ({ store, manifest, state, readOnly }) => {
    const channel = cartReminderChannelOf(manifest.id);
    if (!channel) return null;
    const [settings, results] = await Promise.all([
      getCartReminderSettings(store.sellerId, store.id, channel),
      getCartReminderResults(store.sellerId, store.id, channel),
    ]);
    return (
      <CartRemindersApp
        channel={channel}
        storeId={store.id}
        storeName={store.name}
        live={(state.cartReminders ?? []).some((key) => key === manifest.id)}
        installed={state.installs.some((install) => install.appKey === manifest.id)}
        readOnly={readOnly}
        initial={settings}
        results={results}
        resultsDays={CART_REMINDER_RESULTS_DAYS}
        walletPiastres={state.walletPiastres ?? null}
      />
    );
  },
};

