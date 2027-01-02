/**
 * Seller storefronts ({subdomain}.tallaby.com, or the seller's own domain)
 * on the server side.
 *
 * The request host decides which cart a shopper is using: the marketplace
 * cart on tallaby.com, or that seller's own cart on their subdomain. Every
 * cart / checkout / coupon lookup goes through `activeCartWhere`, so server
 * actions pick the right cart without callers passing anything.
 */

import { readStoreAddress } from "@workspace/lib/stores/address";
import { headers } from "next/headers";
import { parseStoreCurrency, type CurrencyLabel, type StoreCurrency } from "@workspace/lib";
import { unstable_cache } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import {
  db,
  carts,
  sellers,
  sellerSubdomainRedirects,
  sellerCustomDomains,
  stores,
  templateInstalls,
  eq,
  and,
  isNull,
  sql,
} from "@workspace/db";
import { categoryTags, createCachedQuery, productTags, sellerTags, storeTags } from "@workspace/cache";
import { getOrderLock, isActivatedByMoney, storeMayBeBillingOffline } from "@workspace/lib/billing/order-lock";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import {
  hostnameOf,
  isPlatformHost,
  storeBaseLocale,
  storeSubdomainFromHost,
  storeUrl,
  type StorefrontLocale,
} from "@workspace/lib/storefront";
import { customDomainPublicHostSql, findSubdomainForCustomDomain } from "@workspace/lib/storefront/server";
import { publicStoreSocialLinks } from "@workspace/lib/stores";
import { parseStoreSeo } from "@workspace/lib/stores";
import { storeHasVisibleProducts } from "@workspace/lib/stores/server";
import type { StoreCatalogScope } from "@workspace/lib/stores/scope/server";
import { readRenderSwitch as isSwitchOn } from "@/lib/platform-switches.server";
import { getStorefrontGateway, isTallabyPayConfigured } from "@workspace/lib/payments/store-gateways/server";
import { getTallabyPaySettings } from "@workspace/lib/tallaby-pay/server";
import { storeCategoryGroups, type StoreCategoryFilter } from "@workspace/lib/store-sites/catalog-data";
import type { CategoryPageText } from "@workspace/lib/store-sites/category-page-text";
import { categoryWithDescendants } from "@workspace/lib/store-sites/category-tree";
import { parseStoreApp } from "@workspace/lib/stores/app";
import { parseStoreSalesPopup } from "@workspace/lib/stores/sales-popup";
import { parseStoreTopLoader } from "@workspace/lib/stores/top-loader";
import { parseStoreWhatsAppButton } from "@workspace/lib/stores/whatsapp-button";
import { parseStoreCountdownBar } from "@workspace/lib/stores/countdown-bar";
import { parseStoreTrustBadges } from "@workspace/lib/stores/trust-badges";
import { loadingScreenView } from "@workspace/lib/stores/loading-screen";
import { parseStoreHeroBanners } from "@workspace/lib/stores/hero-banners";
import { parseAutoOpenCart } from "@workspace/lib/stores/checkout-form";
import { parseStoreCheckoutPage } from "@workspace/lib/stores/checkout-page";
import { parseStoreMinOrder } from "@workspace/lib/stores/min-order";
import { parseShopFiltersSetting } from "@workspace/lib/stores/shop-filters";
import { parseShowSku } from "@workspace/lib/stores/show-sku";
import { parseCodDeposit } from "@workspace/lib/orders/cod-deposit";
import {
  parseStorePayments,
  storefrontCheckoutMethods,
  storeProfilePaymentMethods,
  type StorefrontCheckoutPayments,
} from "@workspace/lib/payments/store-methods";

/**
 * The storefront subdomain of the current request, or null on tallaby.com.
 * On a seller's own domain (faster-eg.com) it is that store's subdomain.
 */
export async function getRequestStoreSubdomain(): Promise<string | null> {
  return getSubdomainOfHost((await headers()).get("host"));
}

/** The same for any host: null for one of Tallaby's own sites. */
export async function getSubdomainOfHost(host: string | null): Promise<string | null> {
  const subdomain = storeSubdomainFromHost(host);
  if (subdomain || isPlatformHost(host)) return subdomain;
  return getSubdomainForCustomDomain(hostnameOf(host));
}

/**
 * Origin to send shoppers back to after leaving the site (payment pages):
 * the store they bought from (faster-eg.com, faster.tallaby.com), or the
 * marketplace. Only hosts that resolve to a store are trusted.
 */
export async function getRequestSiteUrl(): Promise<string> {
  const host = (await headers()).get("host");
  if (host && (await getRequestStoreSubdomain())) {
    const protocol = process.env.NODE_ENV === "development" ? "http" : "https";
    return `${protocol}://${host}`;
  }
  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "http://localhost:3000";
}

/** Cached `faster-eg.com` → "faster" for active custom domains. */
function getSubdomainForCustomDomain(domain: string) {
  return unstable_cache(
    () => findSubdomainForCustomDomain(domain),
    [`storefront-domain-${domain}`],
    { tags: ["sellers", sellerTags.customDomain(domain)], revalidate: 300 },
  )();
}

export type StoreSiteStatus = "draft" | "published" | "unpublished";

/**
 * The store's website is offline: never published yet ('draft', every new
 * store) or switched off by the seller ('unpublished', "Website live" off).
 * Visitors only ever see a published site (owner, 2026-10-21).
 */
export function isStorefrontOffline(store: Pick<Storefront, "siteStatus">): boolean {
  return store.siteStatus !== "published";
}

/** Thrown inside the cached read below so "not activated" is never stored: the Data Cache keeps results, not errors. */
const NOT_ACTIVATED = new Error("seller not activated");

/**
 * "This seller is activated by money" (an approved top-up, or a wallet balance
 * that was ever above zero), kept for a day per seller. That can never be
 * undone, so `true` is safe to keep; anything else (not activated, Pro only,
 * a failed read) throws and is not stored, so it is read again next time. Only
 * the boolean is cached, never a balance or a top-up (CLAUDE.md rule 8).
 */
const getSellerActivatedByMoney = createCachedQuery({
  name: "storefront:activated-by-money:v1",
  ttl: 86_400,
  tags: (sellerId: string) => [sellerTags.detail(sellerId)],
  query: async (sellerId: string): Promise<true> => {
    if (!(await isActivatedByMoney(sellerId))) throw NOT_ACTIVATED;
    return true;
  },
});

/** The day-long "activated" answer; false means "not known to be activated", never "not activated". */
async function isSellerKnownActivated(sellerId: string): Promise<boolean> {
  try {
    return await getSellerActivatedByMoney(sellerId);
  } catch {
    return false;
  }
}

/**
 * One seller's stores are offline for billing (ROADMAP.md F-84i, owner
 * 2026-11-17, docs/seller-top-up-rules.md; `storeOffline` in
 * @workspace/lib/billing/order-lock): the trial's days are over, not activated
 * and no top-up in review. Cached 30 s per seller (the boolean only, never a
 * balance). An activated seller is answered from the day-long cache above, so
 * their storefront pays no query; the rest read the order lock at most once
 * per 30 s. A stale "offline" after a top-up clears within 30 s. getOrderLock
 * fails open (online) on any error.
 */
const getSellerBillingOffline = createCachedQuery({
  name: "storefront:billing-offline:v2",
  ttl: 30,
  tags: (sellerId: string) => [sellerTags.detail(sellerId)],
  query: async (sellerId: string) => {
    if (await isSellerKnownActivated(sellerId)) return false;
    return (await getOrderLock(sellerId)).storeOffline;
  },
});

/**
 * Whether the store's seller has it offline for billing. Runs on every
 * storefront request, so the common cases cost no query: a seller still inside
 * the trial's days is online from the cached profile's `sellerCreatedAt`
 * alone, and an activated seller from the cached answers above. `fresh` skips
 * the 30 s cache (placing an order): only a seller not known to be activated
 * reads the order lock.
 */
export async function isStoreBillingOffline(
  store: { id: string; sellerCreatedAt: string | null },
  { fresh = false }: { fresh?: boolean } = {},
): Promise<boolean> {
  if (!storeMayBeBillingOffline(store.sellerCreatedAt)) return false;
  try {
    if (!fresh) return await getSellerBillingOffline(store.id);
    if (await isSellerKnownActivated(store.id)) return false;
    return (await getOrderLock(store.id)).storeOffline;
  } catch {
    return false;
  }
}

/** Offline for visitors for any reason: the site isn't published, or billing (`isStoreBillingOffline`). */
export async function isStorefrontOfflineForVisitors(
  store: Pick<Storefront, "id" | "siteStatus" | "sellerCreatedAt">,
): Promise<boolean> {
  return isStorefrontOffline(store) || (await isStoreBillingOffline(store));
}

/**
 * Why an offline store is offline. Only for a store already known to be
 * offline: then a published site is offline for billing ("expired"). An
 * unpublished one stays "unpublished" whatever the billing says, because a
 * top-up alone would not bring it back. Pure.
 */
export function storeOfflineReason(store: Pick<Storefront, "siteStatus">): "expired" | "unpublished" {
  return isStorefrontOffline(store) ? "unpublished" : "expired";
}

export type Storefront = NonNullable<
  Awaited<ReturnType<typeof getStorefrontBySubdomain>>
>;

/** What the store sells in the page's language, falling back to the other one. */
export function storeCategoryLabel(
  store: Pick<Storefront, "storeCategory" | "storeCategoryAr">,
  locale: string,
): string | null {
  const label =
    locale === "ar"
      ? store.storeCategoryAr || store.storeCategory
      : store.storeCategory || store.storeCategoryAr;
  return label?.trim() || null;
}

/**
 * A store's public storefront profile, by its current subdomain (PLAN.md
 * P5-00). The host resolves to a STORE (active, not deleted, seller approved);
 * a seller can own several. The shape is unchanged for the storefront pages:
 * `id` is still the owning SELLER (products and categories are per seller),
 * `storeId` is the store itself.
 */
export function getStorefrontBySubdomain(subdomain: string) {
  return unstable_cache(
    async () => {
      const [row] = await db
        .select({
          storeId: stores.id,
          isPrimaryStore: stores.isPrimary,
          catalogMode: stores.catalogMode,
          name: stores.name,
          subdomain: stores.subdomain,
          description: stores.description,
          logoUrl: stores.logoUrl,
          faviconUrl: stores.faviconUrl,
          bannerUrl: stores.bannerUrl,
          contact: stores.contact,
          storeCategory: stores.storeCategory,
          storeCategoryAr: stores.storeCategoryAr,
          seo: stores.seo,
          settings: stores.settings,
          siteStatus: stores.siteStatus,
          supportedLocales: stores.supportedLocales,
          defaultLocale: stores.defaultLocale,
          sellerId: sellers.id,
          sellerCreatedAt: sellers.createdAt,
          slug: sellers.slug,
          storeRating: sellers.storeRating,
          positiveRatingPercent: sellers.positiveRatingPercent,
          totalRatings: sellers.totalRatings,
          isVerified: sellers.isVerified,
          joinDate: sellers.joinDate,
          freeDelivery: sellers.freeDelivery,
          // The newest template install not undone. The subquery names its tables: in a Drizzle select
          // the columns may render without their table (see storeTemplateChosen).
          templateKey: sql<string | null>`(SELECT ti.template_key FROM ${templateInstalls} ti WHERE ti.store_id = "stores"."id" AND ti.undone_at IS NULL ORDER BY ti.installed_at DESC LIMIT 1)`,
        })
        .from(stores)
        .innerJoin(sellers, eq(sellers.id, stores.sellerId))
        .where(
          and(
            eq(stores.subdomain, subdomain),
            eq(stores.status, "active"),
            isNull(stores.deletedAt),
            eq(sellers.status, "approved"),
          ),
        )
        .limit(1);
      if (!row) return null;

      const [domain] = await db
        .select({ domain: customDomainPublicHostSql() })
        .from(sellerCustomDomains)
        .where(and(eq(sellerCustomDomains.storeId, row.storeId), eq(sellerCustomDomains.status, "active")))
        .limit(1);

      const contact = (row.contact ?? {}) as { email?: string; phone?: string; whatsapp?: string };
      return {
        id: row.sellerId,
        /** When the seller signed up: the no-query fast path of `isStoreBillingOffline`. */
        sellerCreatedAt: row.sellerCreatedAt ?? null,
        storeId: row.storeId,
        isPrimaryStore: row.isPrimaryStore,
        catalogMode: row.catalogMode,
        displayName: row.name,
        slug: row.slug,
        subdomain: row.subdomain,
        description: row.description,
        storeDescription: row.description,
        logoUrl: row.logoUrl,
        faviconUrl: row.faviconUrl,
        bannerUrl: row.bannerUrl,
        storeRating: row.storeRating,
        positiveRatingPercent: row.positiveRatingPercent,
        totalRatings: row.totalRatings,
        isVerified: row.isVerified,
        joinDate: row.joinDate,
        freeDelivery: row.freeDelivery,
        supportEmail: contact.email ?? null,
        supportPhone: contact.phone ?? null,
        /** Store settings WhatsApp number; sections fall back to the phone. */
        supportWhatsapp: contact.whatsapp ?? null,
        /** Store settings › General › Contact and address; written in the page's language with `formatStoreAddress`. */
        address: readStoreAddress(row.contact),
        storeCategory: row.storeCategory,
        storeCategoryAr: row.storeCategoryAr,
        /** Website › Domain & SEO (P4-14), re-validated field by field. */
        seo: parseStoreSeo(row.seo),
        /** Store settings › General: the label (symbol) of the store's website currency, "EGP" by default. */
        currencyLabel: parseStoreCurrency(row.settings).label,
        /** The store's currency: what its orders are placed in (ROADMAP.md F-61). */
        currency: parseStoreCurrency(row.settings).currency,
        // The seller legal address is no longer collected (owner, 2026-11-27), so no governorate.
        governorate: null as string | null,
        /** The store's own domain once live (faster-eg.com), else null. */
        customDomain: domain?.domain ?? null,
        /** Enabled social links (Website › Social media, P4-15), read live from the store row. */
        social: publicStoreSocialLinks(row.contact),
        /** Checkout methods (Store settings › Payment methods; cash on delivery by default), for footer payment rows. */
        /** Store settings › App (ROADMAP.md F-36): the footer's Download application button. */
        app: parseStoreApp(row.settings),
        /** Store settings › Sales pop-up (ROADMAP.md F-22): on/off, delay and pages. */
        salesPopup: parseStoreSalesPopup(row.settings),
        /** Apps › Top loader (owner, 2026-11-27): on by default; off, or a custom #rrggbb colour. */
        topLoader: parseStoreTopLoader(row.settings),
        /** Apps › WhatsApp button (owner, 2026-11-27): its settings; shown only while the app is installed (read apart). */
        whatsappButton: parseStoreWhatsAppButton(row.settings),
        /** Apps › Trust badges and Countdown bar (F-124j, F-124k): shown only while the app is installed (read apart). */
        trustBadges: parseStoreTrustBadges(row.settings),
        countdownBar: parseStoreCountdownBar(row.settings),
        /** Website › Design › Loading screen (ROADMAP.md F-96): null when off or invalid; media only from this store's own folder. */
        loadingScreen: loadingScreenView(row.settings, {
          sellerId: row.sellerId,
          storeId: row.storeId,
          supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
        }),
        /** Website › Design › Store banner ("Design always wins", owner 2026-12-02): drawn over the home hero's photos; null = not set. */
        heroBanners: parseStoreHeroBanners(row.settings),
        /** Store settings › Checkout › Minimum order (ROADMAP.md F-13b), for the cart's "add X more". Checkout reads it fresh. */
        autoOpenCart: parseAutoOpenCart(row.settings),
        /** Store settings › Checkout: the "Buy now" button on product pages (F-194). */
        buyNow: parseStoreCheckoutPage(row.settings).buyNow,
        minOrder: parseStoreMinOrder(row.settings),
        /** Store settings › General › Products page filters (F-154e): the seller's pick; "auto" follows the theme. */
        shopFilters: parseShopFiltersSetting(row.settings),
        /** Store settings › General › Product code (F-173): shown on the product page. */
        showSku: parseShowSku(row.settings),
        /** The template the store last installed (not undone), or null; read for the filters' "auto" layout. */
        templateKey: row.templateKey ?? null,
        // + the connected card gateway's logos (Visa, Mastercard, Meeza…; ROADMAP.md F-39).
        paymentMethods: storeProfilePaymentMethods(row.settings, await getStorefrontGateway(row.storeId, row.sellerId)).map((m) => m.key),
        /**
         * Builder site state: "draft" (never published), "published", or
         * "unpublished" (the seller took the website offline). Both "draft"
         * and "unpublished" show "store offline" on every storefront route.
         */
        siteStatus: row.siteStatus as StoreSiteStatus,
        /** Store settings › Languages: more than one means the header gets a language switcher. */
        supportedLocales: row.supportedLocales,
        /** Store settings › General: the language of the store's unprefixed address ("ar" or "en"). */
        defaultLocale: storeBaseLocale(row.defaultLocale),
      };
    },
    // v28: + buyNow (F-194). v27: + address (F-192). v26: + trustBadges and countdownBar (F-124j, k). v25: + showSku (F-173). v24: + shopFilters and templateKey (F-154e). v23: + autoOpenCart. v22: + heroBanners (Design page banners). v21: + whatsappButton (WhatsApp button app). v20: + topLoader (Top loader app). v19: + loadingScreen (F-96). v18: + sellerCreatedAt (billing offline fast path). v17: + defaultLocale (unprefixed address language). v16: paymentMethods include the card gateway's logos. v15: + currency. v14: + minOrder (F-13b). v13: + salesPopup (F-22). v12: + app (store app download button). v11: + paymentMethods (footer payment rows). v10: + supportedLocales (header language switcher). v9: + siteStatus (offline stores). v6: + seo (P4-14) and social links (P4-15). v4: resolves through stores (P5-00).
    [`storefront-v28-${subdomain}`],
    { tags: ["sellers", sellerTags.subdomain(subdomain)], revalidate: 3600 },
  )();
}

/** The current subdomain of the store a replaced subdomain belonged to. */
export function getRenamedStoreSubdomain(oldSubdomain: string) {
  return unstable_cache(
    async () => {
      const [row] = await db
        .select({ subdomain: stores.subdomain })
        .from(sellerSubdomainRedirects)
        .innerJoin(stores, eq(stores.id, sellerSubdomainRedirects.storeId))
        .where(and(eq(sellerSubdomainRedirects.subdomain, oldSubdomain), isNull(stores.deletedAt)))
        .limit(1);
      return row?.subdomain ?? null;
    },
    [`storefront-redirect-v2-${oldSubdomain}`],
    { tags: ["sellers", sellerTags.subdomain(oldSubdomain)], revalidate: 3600 },
  )();
}

/**
 * The default language of the store this request's host belongs to (what its
 * unprefixed address shows), or null on tallaby.com and unknown hosts. From
 * the cached storefront profile, never from the request body.
 */
export async function getRequestStoreDefaultLocale(): Promise<StorefrontLocale | null> {
  const subdomain = await getRequestStoreSubdomain();
  if (!subdomain) return null;
  return (await getStorefrontBySubdomain(subdomain))?.defaultLocale ?? null;
}

/** The storefront a cart belongs to: the store, and the seller who owns it. */
export type CartScope = { storeId: string; sellerId: string; currency: StoreCurrency };

/**
 * The store whose cart the current request uses, or null for the marketplace
 * cart. Resolved from the request HOST only, never from the request body. An
 * unknown subdomain also yields null; its pages 404.
 */
export async function getCartScope(): Promise<CartScope | null> {
  const subdomain = await getRequestStoreSubdomain();
  if (!subdomain) return null;
  const store = await getStorefrontBySubdomain(subdomain);
  return store ? { storeId: store.storeId, sellerId: store.id, currency: store.currency } : null;
}

/**
 * Seller id whose storefront the current request is on, or null on the
 * marketplace. Kept for callers that only need "storefront or not".
 */
export async function getCartStoreSellerId(): Promise<string | null> {
  return (await getCartScope())?.sellerId ?? null;
}

/**
 * Whether this cart belongs to a store whose website is offline, or whose
 * seller has it offline for billing. Checked from the cart row (not the
 * request host), so an offline store takes no orders whatever host the
 * request comes from. Read fresh, never cached.
 */
export async function isCartStoreOffline(cartId: string): Promise<boolean> {
  const [row] = await db
    .select({ siteStatus: stores.siteStatus, status: stores.status, deletedAt: stores.deletedAt, sellerId: sellers.id, sellerCreatedAt: sellers.createdAt })
    .from(carts)
    .innerJoin(stores, eq(stores.id, carts.storeId))
    .innerJoin(sellers, eq(sellers.id, stores.sellerId))
    .where(eq(carts.id, cartId))
    .limit(1);
  if (!row) return false;
  // Archived, suspended or deleted: its address no longer opens, and a cart left from before can't order.
  if (row.status !== "active" || row.deletedAt) return true;
  if (isStorefrontOffline({ siteStatus: row.siteStatus as StoreSiteStatus })) return true;
  return isStoreBillingOffline({ id: row.sellerId, sellerCreatedAt: row.sellerCreatedAt }, { fresh: true });
}

/**
 * Whether the current request is on the host of a store whose website is
 * offline (checkout and other pass-through pages on a store host).
 */
export async function isRequestStoreOffline(): Promise<boolean> {
  return (await getRequestOfflineStore()) !== null;
}

/** The store of the current request's host when its website is offline, else null. */
export async function getRequestOfflineStore(): Promise<Storefront | null> {
  const subdomain = await getRequestStoreSubdomain();
  if (!subdomain) return null;
  const store = await getStorefrontBySubdomain(subdomain);
  return store && (await isStorefrontOfflineForVisitors(store)) ? store : null;
}

/**
 * The checkout methods of the storefront this request is on (Store settings ›
 * Payment methods), or null on the marketplace. Read fresh on every call, not
 * from the cached storefront profile, so a seller's change applies at once.
 */
export async function getStorefrontCheckoutPayments(): Promise<StorefrontCheckoutPayments | null> {
  const scope = await getCartScope();
  if (!scope) return null;
  const [row] = await db
    .select({ settings: stores.settings })
    .from(stores)
    .where(and(eq(stores.id, scope.storeId), eq(stores.sellerId, scope.sellerId)))
    .limit(1);
  const settings = row?.settings as Record<string, unknown> | null | undefined;
  // The store's online gateway, when connected (ROADMAP.md F-39). Tallaby Pay (F-100) is hidden
  // while this app has no Tallaby EasyKash key, so checkout never offers a payment it can't start.
  const connected = row ? await getStorefrontGateway(scope.storeId, scope.sellerId) : null;
  const gateway = connected?.provider === "tallaby_pay" && !isTallabyPayConfigured() ? null : connected;
  // F-100j: when the store's customers pay the Tallaby Pay fee, checkout shows the live
  // rate (read fresh, like getStorefrontGateway, so an Admin change shows on the next page).
  const feeBps = gateway?.provider === "tallaby_pay" && gateway.feePayer === "customer" ? (await getTallabyPaySettings()).feeBps : null;
  return storefrontCheckoutMethods(
    parseStorePayments(settings?.payments),
    gateway,
    parseStoreCurrency(settings).currency,
    parseCodDeposit(settings),
    feeBps,
  );
}

/** The label a store's checkout shows prices with, read fresh. */
export async function getStoreCurrencyLabel(storeId: string): Promise<CurrencyLabel> {
  const [row] = await db.select({ settings: stores.settings }).from(stores).where(eq(stores.id, storeId)).limit(1);
  return parseStoreCurrency(row?.settings).label;
}

/**
 * WHERE clause for a user's active cart in the given storefront scope. Each
 * STORE has its own cart (a seller's two stores do not share one); the
 * marketplace cart has no store.
 */
export function activeCartWhere(userId: string, scope: { storeId: string; sellerId?: string } | null) {
  return and(
    eq(carts.userId, userId),
    eq(carts.status, "active"),
    scope ? eq(carts.storeId, scope.storeId) : isNull(carts.storeSellerId),
  );
}

export type StorefrontCategory = {
  /** The seller category id; for a Tallaby root group, its slug (or id when slugless). */
  key: string;
  /** The seller's own category (0068); null for a Tallaby root group. */
  sellerCategoryId: string | null;
  /** The Tallaby category the seller category was picked from. */
  sourceCategoryId: string | null;
  name: string | null;
  nameAr: string | null;
  /** Names in store languages other than Arabic and English (0210, F-144a): read through `taxonomyName`. */
  translations?: Record<string, string> | null;
  /** Its own description and search texts (0221, F-165): read through `categoryTexts`. */
  pageText?: CategoryPageText | null;
  productCount: number;
  /** The Tallaby categories (`products.category_id`) of its products; filter with `storeCategoryFilter`. */
  categoryIds: string[];
  /** The key of the category it sits directly in (F-95); null for a main category. */
  parentKey: string | null;
  /** The categories directly in it (with products, theirs or further down), in order. Its count includes everything inside it, at any level. */
  childKeys: string[];
  /** Latest `updated_at` of its products (UTC, "YYYY-MM-DDTHH:MM:SSZ"): its sitemap lastmod. */
  lastProductUpdatedAt?: string | null;
  /**
   * Public URL of the category photo: the seller's own category image when
   * they added one, else the first image of their best-rated product in it.
   */
  coverImage: string | null;
};

/**
 * The `getProducts` filter for one store category's products: its own and
 * those of every category inside it, at any level (F-95, F-125), looked up in
 * `categories` (the same `getStorefrontCategories` list).
 */
export function storeCategoryFilter(
  category: StorefrontCategory,
  categories: readonly Pick<StorefrontCategory, "key" | "sellerCategoryId" | "sourceCategoryId" | "parentKey">[],
): StoreCategoryFilter {
  const byKey = new Map(categories.map((c) => [c.key, c]));
  const inside = category.childKeys.length
    ? categoryWithDescendants(
        category.key,
        categories.map((c) => ({ id: c.key, parentId: c.parentKey })),
      ).slice(1)
    : [];
  const children = inside.flatMap((key) => {
    const child = byKey.get(key);
    return child?.sellerCategoryId ? [{ sellerCategoryId: child.sellerCategoryId, sourceCategoryId: child.sourceCategoryId }] : [];
  });
  return { sellerCategoryId: category.sellerCategoryId, sourceCategoryId: category.sourceCategoryId, categoryIds: category.categoryIds, children };
}

/**
 * The catalog scope of a store host (F-87c): its store and the
 * `stores_catalog_split` switch, read once per request and never inside a
 * cached function. A cached read takes both as key parts, so an entry never
 * mixes stores or catalog modes. Only a store resolved from the request host
 * goes in, never a client value (CLAUDE.md rule 5).
 */
export async function storefrontCatalog(store: Pick<Storefront, "storeId">): Promise<StoreCatalogScope> {
  return { storeId: store.storeId, catalogSplit: await isSwitchOn("stores_catalog_split") };
}

/** Key part for a catalog mode: the cache key of every store catalog read carries it. */
const splitKey = (catalogSplit: boolean) => (catalogSplit ? "split" : "shared");

/** The tags of a store catalog read: the seller (until the split), the store's products and its catalog picks. */
export function storefrontCatalogTags(sellerId: string, storeId: string): string[] {
  return [productTags.seller(sellerId), productTags.store(sellerId, storeId), storeTags.catalog(sellerId, storeId)];
}

/**
 * Whether the store shows at least one product (`productInStore`, scope
 * `shown`). A store without one is kept out of search: noindex and an empty
 * sitemap (PLAN.md §10.3, P5-04). Cached per store and catalog mode, with the
 * store's catalog tags.
 */
export async function storeHasProducts(store: Pick<Storefront, "id" | "storeId">): Promise<boolean> {
  const { catalogSplit } = await storefrontCatalog(store);
  return unstable_cache(
    () => storeHasVisibleProducts(store.id, store.storeId, { catalogSplit }),
    [`storefront-has-products-v2-${store.id}-${store.storeId}-${splitKey(catalogSplit)}`],
    { tags: storefrontCatalogTags(store.id, store.storeId), revalidate: 3600 },
  )();
}

/**
 * Whether search engines may index this store: website online, indexing on
 * and something to sell. An offline store gets noindex and an empty sitemap.
 */
export async function isStorefrontIndexable(
  store: Pick<Storefront, "id" | "storeId" | "seo" | "siteStatus" | "sellerCreatedAt">,
): Promise<boolean> {
  if (await isStorefrontOfflineForVisitors(store)) return false;
  return store.seo.indexing && (await storeHasProducts(store));
}

/**
 * One store's categories (`storeCategoryGroups`: the seller's own categories,
 * else Tallaby roots), each with its photo; only the products the store shows
 * count (`productInStore`, scope `shown`). `storeId` is the store host's store.
 * Cached per seller, store and catalog mode (the switch is read here, outside
 * the cached function).
 */
export async function getStorefrontCategories(sellerId: string, storeId: string) {
  const { catalogSplit } = await storefrontCatalog({ storeId });
  return unstable_cache(
    async () => {
      try {
        const groups = await storeCategoryGroups(sellerId, { storeId, catalogSplit });
        return groups.map(({ ownImage, productImage: cover, productIds: _productIds, ...rest }): StorefrontCategory => {
          // Image entries are either a storage path or { url }.
          const productImage = typeof cover === "string" ? cover : ((cover as { url?: string } | null)?.url ?? null);
          // The seller's own category photo first; without one, a photo of a product in it.
          const own = ownImage ? getPublicUrl(ownImage, "categories") : "";
          return { ...rest, coverImage: own || (productImage ? getPublicUrl(productImage, "products") || null : null) };
        });
      } catch (error) {
        console.error("Error fetching storefront categories:", error);
        return [] as StorefrontCategory[];
      }
    },
    // v7: + pageText (F-165). v6: + translations (store languages, F-144a). v5: lastProductUpdatedAt (store sitemap lastmod). v4: main and sub-categories (F-95: parentKey, childKeys, rolled-up
    // counts). v3: always per store and catalog mode (F-87c). v2: seller categories (storeCategoryGroups); never read a cached root-only list.
    [`storefront-categories-v7-${sellerId}-${storeId}-${splitKey(catalogSplit)}`],
    {
      // The store's own tags (every product write purges its store and seller) plus the Tallaby
      // taxonomy (root names and slugs); never categoryTags.all(), which any seller's product write purges.
      tags: [...storefrontCatalogTags(sellerId, storeId), categoryTags.taxonomy()],
      revalidate: 3600,
    },
  )();
}

/**
 * The storefront for a route's `[subdomain]` param. A subdomain the seller
 * has since changed redirects to the new one; anything else is a 404.
 */
export async function resolveStorefront(subdomain: string): Promise<Storefront> {
  // Store pages render per request (Cache Components): everything after this
  // is request-time work, so the clock reads below it (trial days, the switch
  // memo, section countdowns) are not refused as prerender reads.
  await connection();
  const store = await getStorefrontBySubdomain(subdomain);
  if (store) return store;

  const renamed = await getRenamedStoreSubdomain(subdomain);
  if (renamed) {
    const store = await getStorefrontBySubdomain(renamed);
    redirect(storeUrl(renamed, store?.customDomain));
  }
  notFound();
}
