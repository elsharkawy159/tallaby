/**
 * Storefront metadata built from the store and its SEO settings (PLAN.md
 * §10.4, P4-14, P5-04). Pure, so the layout and the tests share one rule set.
 */
import type { Metadata } from "next";
import { storeBaseLocale, storeLocalePath, storeUrl } from "@workspace/lib/storefront";
import { appIconVersion, appShortName } from "@workspace/lib/stores/app";
import {
  FACEBOOK_DOMAIN_VERIFICATION_RE,
  GOOGLE_SITE_VERIFICATION_RE,
  applyTitleTemplate,
  effectiveTitleTemplate,
  readSeoKeywords,
  storeDefaultKeywords,
  storeSeoFallback,
  type StoreSeo,
} from "@workspace/lib/stores";
import { CATEGORY_VIEW_ALL } from "@/lib/store-site/category-landing.lib";
import { shopFilterCount, type ShopFilters } from "@/lib/store-site/shop-filters.lib";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import { SHARE_IMAGE_SIZE, SHARE_IMAGE_TYPE } from "@/lib/share-image/share-image.lib";
import { tabIcon } from "@/lib/store-site/optimize-image.lib";
import { buildAlternates, buildLocalizedUrl } from "@/lib/sitemap/sitemap.lib";
import { isStoreLanguage, type StoreLanguage } from "@workspace/lib/i18n/store-languages";

/** Robots value for a store kept out of search; links are still followed. */
export const STORE_NOINDEX = { index: false, follow: true } as const;

export type StoreMetadataInput = {
  displayName: string;
  subdomain: string;
  customDomain: string | null;
  description: string | null;
  storeDescription?: string | null;
  logoUrl: string | null;
  /** Website › Design system › Brand (P4-13); the logo is the fallback icon. */
  faviconUrl?: string | null;
  bannerUrl: string | null;
  seo: StoreSeo;
  /** Store settings › Languages. A language the store doesn't offer gets no hreflang and no sitemap URL. */
  supportedLocales?: readonly string[] | null;
  /** Store settings › General: the language of the unprefixed address (and x-default). Arabic when not given. */
  defaultLocale?: string | null;
  /**
   * The extra languages (besides Arabic and English) whose shared storefront
   * UI words are ready, so the proxy routes them (F-144a; `withSeoLanguages`
   * in lib/storefront-languages.server.ts). Without it only Arabic and
   * English get hreflang, as before.
   */
  readyLanguages?: readonly string[] | null;
  /** Enabled social links (Website › Social media); an X link gives the `twitter:site` handle. */
  social?: readonly { platform: string; url: string }[] | null;
  /** The store's category (Store settings), for the default keywords. */
  storeCategory?: string | null;
  storeCategoryAr?: string | null;
};

/**
 * The store's `<meta name="keywords">`: what the seller saved in Website ›
 * SEO, else its name and category (storeDefaultKeywords, the same default the
 * dashboard shows).
 */
export function storeKeywords(store: Pick<StoreMetadataInput, "displayName" | "seo" | "storeCategory" | "storeCategoryAr">): string[] {
  if (store.seo.keywords?.length) return store.seo.keywords;
  return storeDefaultKeywords({ name: store.displayName, storeCategory: store.storeCategory, storeCategoryAr: store.storeCategoryAr });
}

/** One Open Graph image; size and type only when they are known. */
export type StoreShareImage = { url: string; width?: number; height?: number; type?: string; alt?: string };

/** The store's logo drawn as a share card on the store's own host (app/share-card.jpg). */
export const LOGO_SHARE_CARD_PATH = "/share-card.jpg";

/** Link previews show about this much; longer text is cut at a word. */
export const SHARE_DESCRIPTION_MAX = 200;

/** The description of a shared link: one line, at most SHARE_DESCRIPTION_MAX characters. */
export function shareDescription(text: string | null | undefined): string | undefined {
  const flat = text?.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (!flat) return undefined;
  if (flat.length <= SHARE_DESCRIPTION_MAX) return flat;
  const cut = flat.slice(0, SHARE_DESCRIPTION_MAX - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > SHARE_DESCRIPTION_MAX * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** The store's X handle ("@name") from its saved X link, for `twitter:site`; never Tallaby's. */
export function storeXHandle(social: StoreMetadataInput["social"]): string | undefined {
  for (const link of social ?? []) {
    if (link.platform !== "x") continue;
    const match = /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})(?:[/?#]|$)/i.exec(link.url);
    if (match && !["home", "intent", "share", "i"].includes(match[1]!.toLowerCase())) return `@${match[1]}`;
  }
  return undefined;
}

/**
 * A large card when the page has a share image, plus the store's own
 * `twitter:site`. Next fills title, description and image from Open Graph,
 * and this replaces the tallaby.com one of the (shop) layout whole.
 */
function storeTwitter(store: Pick<StoreMetadataInput, "social">, image: StoreShareImage | null): NonNullable<Metadata["twitter"]> {
  const site = storeXHandle(store.social);
  return { card: image ? "summary_large_image" : "summary", ...(site && { site }) };
}

/** A store content language (any registry code since F-144a; Arabic and English for most stores). */
export type StoreLocale = StoreLanguage;

/**
 * The languages search engines are told about: Arabic/English as the store
 * offers them (an empty or unusable setting means both, the default), then
 * the store's other languages that are `ready` (their shared UI words are
 * filled, so the proxy routes their prefix; F-144a), in the store's order.
 * A listed language that isn't ready is never named: its prefix redirects.
 */
export function storeIndexLocales(
  supported: readonly string[] | null | undefined,
  ready?: readonly string[] | null,
): StoreLocale[] {
  const locales = (["ar", "en"] as const).filter((locale) => supported?.includes(locale));
  const base: StoreLocale[] = locales.length ? locales : ["ar", "en"];
  if (!ready?.length || !supported?.length) return base;
  const extras = [...new Set(supported)].filter(
    (code): code is StoreLocale => code !== "ar" && code !== "en" && isStoreLanguage(code) && ready.includes(code),
  );
  return [...base, ...extras];
}

/**
 * Canonical and hreflang of one store page. `paths` is the path in every
 * language, or per language where they differ (product slugs). A shared path
 * (pages, categories, the catalog) is named in every language the store
 * routes: its content falls back, but the page's words are that language. A
 * product passes only the languages it has a real translation row in, so an
 * untranslated product never claims one. A page opened in a language the
 * store doesn't offer (or the product lacks) names the offered one as
 * canonical, so it never competes with it. One language means no hreflang at
 * all. The store's default language is unprefixed and is the x-default.
 */
export function storeAlternates(
  store: Pick<StoreMetadataInput, "subdomain" | "customDomain" | "supportedLocales" | "defaultLocale" | "readyLanguages">,
  locale: string,
  paths: string | Partial<Record<StoreLocale, string>>,
): { canonical: string; languages?: Record<string, string> } {
  const base = storeUrl(store.subdomain, store.customDomain);
  const first = storeBaseLocale(store.defaultLocale);
  const other: StoreLocale = first === "ar" ? "en" : "ar";
  const urls: Partial<Record<StoreLocale, string>> = {};
  for (const l of storeIndexLocales(store.supportedLocales, store.readyLanguages)) {
    const path = typeof paths === "string" ? paths : paths[l];
    if (path !== undefined) urls[l] = buildLocalizedUrl(base, l, path, first);
  }
  const current = isStoreLanguage(locale) ? urls[locale] : undefined;
  const anyPath = typeof paths === "string" ? paths : (paths[first] ?? paths[other] ?? "");
  const canonical = current ?? urls[first] ?? urls[other] ?? buildLocalizedUrl(base, locale === "en" ? "en" : "ar", anyPath, first);
  return { canonical, ...(Object.keys(urls).length > 1 && { languages: buildAlternates(urls, "", first) }) };
}

/** The public URL of a seller's upload or saved link, or null when there is none usable. */
function sellerImageUrl(image: string | null | undefined): string | null {
  const url = image ? getPublicUrl(image, "sellers") : "";
  return /^https?:\/\//i.test(url) ? url : null;
}

/**
 * The share image of a page with none of its own (owner, 2026-12-29): the SEO
 * image the seller uploaded, else the store's logo as a card, else its cover.
 * A store with none of them has no share image: never Tallaby's.
 */
export function storeShareImage(
  store: Pick<StoreMetadataInput, "displayName" | "seo" | "bannerUrl" | "logoUrl" | "subdomain" | "customDomain">,
): StoreShareImage | null {
  const own = sellerImageUrl(store.seo.shareImageUrl);
  if (own) return { url: own };
  if (sellerImageUrl(store.logoUrl)) {
    const version = appIconVersion(store.logoUrl, store.displayName);
    return {
      url: `${storeUrl(store.subdomain, store.customDomain)}${LOGO_SHARE_CARD_PATH}?v=${version}`,
      ...SHARE_IMAGE_SIZE,
      type: SHARE_IMAGE_TYPE,
    };
  }
  const cover = sellerImageUrl(store.bannerUrl);
  return cover ? { url: cover } : null;
}

/** A Next Open Graph image entry with only the keys that have a value. */
function ogImage(image: StoreShareImage, alt?: string) {
  const text = image.alt || alt;
  return {
    url: image.url,
    ...(image.width && { width: image.width }),
    ...(image.height && { height: image.height }),
    ...(image.type && { type: image.type }),
    ...(text && { alt: text }),
  };
}

/**
 * The Open Graph `og:locale` (language_TERRITORY): Arabic and English as
 * always; another language with its likely region from `Intl` ("fr" →
 * "fr_FR", "ja" → "ja_JP"), or nothing when the runtime can't tell one.
 */
export function ogLocale(locale: string): string | undefined {
  if (locale === "ar") return "ar_EG";
  if (!isStoreLanguage(locale) || locale === "en") return "en_US";
  try {
    const region = new Intl.Locale(locale).maximize().region;
    return region && /^[A-Z]{2}$/.test(region) ? `${locale}_${region}` : undefined;
  } catch {
    return undefined;
  }
}

/** `{ locale }` for an Open Graph object, only when there is one (a key set to undefined clears the layout's). */
const ogLocaleField = (locale: string) => {
  const value = ogLocale(locale);
  return value ? { locale: value } : {};
};

export type StorePageSeo = {
  paths: string | Partial<Record<StoreLocale, string>>;
  title: string;
  description?: string | null;
  /** An absolute URL, or one with its known size and type; the store's share image when there is none. */
  image?: string | StoreShareImage | null;
  imageAlt?: string;
  article?: { publishedTime?: string | null; modifiedTime?: string | null; authors?: string[]; tags?: string[] };
  /** A product page: `product:price:amount` / `product:price:currency` for Facebook and Pinterest. */
  price?: { amount: number; currency: string } | null;
  noindex?: boolean;
  /** The page's own keywords (Website › SEO); without them the layout's store keywords stay. */
  keywords?: readonly string[] | null;
};

/** "1250.5" with no thousands separator and at most two decimals, as Open Graph wants it. */
function ogPriceAmount(amount: number): string {
  return (Math.round(amount * 100) / 100).toFixed(2).replace(/\.00$/, "");
}

/**
 * The metadata of one store page, so every page names its own address, title
 * and image in search and in shared links.
 *
 * Next.js replaces `alternates` and `openGraph` whole, and treats a key set
 * to `undefined` as "clear it": `robots: undefined` wipes the layout's
 * store-wide noindex. So a key is only present when it has a value.
 */
export function storePageMetadata(store: StoreMetadataInput, locale: string, page: StorePageSeo): Metadata {
  const alternates = storeAlternates(store, locale, page.paths);
  const image =
    (typeof page.image === "string" ? (page.image ? { url: page.image } : null) : page.image) || storeShareImage(store);
  const article = page.article;
  const description = shareDescription(page.description);
  const price = page.price && Number.isFinite(page.price.amount) && page.price.amount > 0 && /^[A-Z]{3}$/.test(page.price.currency)
    ? page.price
    : null;
  return {
    title: page.title,
    ...(page.description && { description: page.description }),
    alternates,
    openGraph: {
      ...(article
        ? {
            type: "article" as const,
            ...(article.publishedTime && { publishedTime: article.publishedTime }),
            ...(article.modifiedTime && { modifiedTime: article.modifiedTime }),
            ...(article.authors?.length && { authors: article.authors }),
            ...(article.tags?.length && { tags: article.tags }),
          }
        : { type: "website" as const }),
      url: alternates.canonical,
      siteName: store.displayName,
      ...ogLocaleField(locale),
      title: page.title,
      ...(description && { description }),
      ...(image && { images: [ogImage(image, page.imageAlt)] }),
    },
    // Next fills the rest from Open Graph.
    twitter: storeTwitter(store, image),
    // Next has no product Open Graph type: these render as <meta name=…>, which Facebook and Pinterest read.
    ...(price && {
      other: { "product:price:amount": ogPriceAmount(price.amount), "product:price:currency": price.currency },
    }),
    ...(page.noindex && { robots: STORE_NOINDEX }),
    ...(pageKeywords(page.keywords) && { keywords: pageKeywords(page.keywords) }),
  };
}

/** Saved page keywords re-checked for rendering, or undefined (inherit the store's). */
function pageKeywords(raw: unknown): string[] | undefined {
  const list = readSeoKeywords(raw);
  return list.length ? list : undefined;
}

/**
 * The catalog page's own address and whether it may be indexed. A category is
 * a landing page of its own; sorting is the same page; a search result is not
 * worth indexing. Later pages name themselves, so their products stay reachable.
 * A brand is a landing page too, like a category (owner, 2026-12-02); a
 * category of one brand names itself but is not indexed, so the pairs never
 * multiply the store's indexed pages. A main category's product list (`all`,
 * F-95e) names itself: its plain address shows its sub-categories. A filtered
 * page (F-154c) is not indexed and names the unfiltered list, from its first page.
 */
export function storeCatalogSeo(query: { category?: string; all?: boolean; brand?: string; search?: string; page?: number; filters?: ShopFilters }): { path: string; noindex: boolean } {
  const filtered = Boolean(query.filters && shopFilterCount(query.filters));
  const params = new URLSearchParams();
  if (query.category) params.set("category", query.category);
  if (query.category && query.all) params.set("view", CATEGORY_VIEW_ALL);
  if (query.brand) params.set("brand", query.brand);
  if (query.page && query.page > 1 && !filtered) params.set("page", String(query.page));
  const qs = params.toString();
  return { path: `/products${qs ? `?${qs}` : ""}`, noindex: filtered || Boolean(query.search) || Boolean(query.category && query.brand) };
}

/** The store's own identity for search engines, on its home page. */
export function storeStructuredData(
  store: Pick<StoreMetadataInput, "displayName" | "subdomain" | "customDomain" | "logoUrl" | "description" | "defaultLocale"> & {
    social?: readonly { url: string }[] | null;
    supportEmail?: string | null;
    supportPhone?: string | null;
  },
  locale: string,
): Record<string, unknown>[] {
  const url = storeUrl(store.subdomain, store.customDomain);
  const sameAs = (store.social ?? []).map((link) => link.url).filter((link) => /^https?:\/\//i.test(link));
  return [
    {
      "@context": "https://schema.org",
      "@type": "OnlineStore",
      "@id": `${url}/#store`,
      name: store.displayName,
      url,
      ...(store.logoUrl && { logo: getPublicUrl(store.logoUrl, "sellers") }),
      ...(store.description && { description: store.description }),
      ...(store.supportEmail && { email: store.supportEmail }),
      ...(store.supportPhone && { telephone: store.supportPhone }),
      ...(sameAs.length && { sameAs }),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${url}/#website`,
      name: store.displayName,
      url,
      inLanguage: locale,
      publisher: { "@id": `${url}/#store` },
      // The catalog search (`?q=`, as marketplace search links use), in the store's default language: no prefix.
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${url}${storeLocalePath(storeBaseLocale(store.defaultLocale), "/products", store.defaultLocale)}?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ];
}

/**
 * The title template, with the store name as the fallback. A template that
 * lost its single "%s" (only possible in hand-edited data) is not used.
 */
export function storeTitleTemplate(seo: StoreSeo, displayName: string): string {
  return effectiveTitleTemplate(seo.titleTemplate, displayName);
}

/** The F-48a title and description fallback, shared with the dashboard's SEO page. */
export { storeSeoFallback } from "@workspace/lib/stores";

/**
 * Layout-level metadata for a store host. Builder pages and product pages
 * override the title/description of their own page. The Search Console and
 * Meta tokens are passed only through Next's `verification` field, which
 * renders them as escaped `<meta name="google-site-verification">` and
 * `<meta name="facebook-domain-verification">` tags.
 *
 * The fallback title is `title.absolute` (for pages with no title of their
 * own, like the home page), not `title.default`: Next.js runs the parent
 * (shop) layout's "%s | Tallaby.com" over a default, never over an absolute. A seller who wrote a
 * title template keeps the plain store name there, as before.
 */
export function buildStoreMetadata(
  store: StoreMetadataInput,
  locale: string,
  { indexable, category }: { indexable: boolean; category?: string | null },
): Metadata {
  const url = storeUrl(store.subdomain, store.customDomain);
  const { seo } = store;
  const { title, description } = storeHomeDefaults(store, locale, category);
  const image = storeShareImage(store);
  const icon = store.faviconUrl || store.logoUrl || null;
  const iconVersion = appIconVersion(icon, store.displayName);
  const verification = storeVerification(seo);
  const alternates = storeAlternates(store, locale, "");

  return {
    // Other pages carry the store's name, not Tallaby's.
    title: { absolute: title, template: storeTitleTemplate(seo, store.displayName) },
    description,
    metadataBase: new URL(url),
    alternates,
    openGraph: {
      type: "website",
      url: alternates.canonical,
      siteName: store.displayName,
      ...ogLocaleField(locale),
      title,
      description,
      ...(image && { images: [ogImage(image)] }),
    },
    // The (shop) layout above this one speaks for tallaby.com: nothing of it stays on a store.
    twitter: storeTwitter(store, image),
    // The store's own keywords; tallaby.com's from the (shop) layout never show on a store.
    keywords: storeKeywords(store),
    authors: null,
    creator: null,
    publisher: null,
    category: null,
    icons: {
      // With no favicon or logo, the store's initials (app/app-icon): never Tallaby's icon.
      icon: icon ? tabIcon(getPublicUrl(icon, "sellers")) : `/app-icon/192.png?v=${iconVersion}`,
      // The store app's home-screen icon (ROADMAP.md F-36), drawn from the favicon by /app-icon.
      apple: `/app-icon/180.png?v=${iconVersion}`,
    },
    // Added to the iPhone home screen: the store's name, full screen.
    appleWebApp: { capable: true, title: appShortName(store.displayName), statusBarStyle: "default" },
    // Zero visible products or indexing switched off (PLAN.md §10.3).
    ...(!indexable && { robots: STORE_NOINDEX }),
    ...(verification && { verification }),
  };
}

/** The home page's title and description when its page has no SEO text of its own. */
function storeHomeDefaults(store: StoreMetadataInput, locale: string, category: string | null | undefined) {
  const fallback = storeSeoFallback(store.displayName, category, locale);
  return {
    title: store.seo.titleTemplate ? store.displayName : fallback.title,
    description: store.seo.description || store.description || store.storeDescription || fallback.description,
  };
}

/**
 * What the seller wrote in Website › Pages for the home page, on top of the
 * layout's metadata (which still gives its canonical and hreflang). Nothing
 * written means nothing changes. The store name isn't added to a title that
 * already has it. The title is always `absolute`: the home page sits in the
 * store layout's own segment, so Next.js would give it the (shop) layout's
 * "%s | Tallaby.com" template instead of the store's.
 */
export function storeHomeMetadata(
  store: StoreMetadataInput,
  locale: string,
  seo: { title?: string; description?: string; ogImage?: string; noindex?: boolean; keywords?: readonly string[] } | null | undefined,
  category?: string | null,
): Metadata {
  const keywords = pageKeywords(seo?.keywords);
  if (!seo?.title && !seo?.description && !seo?.ogImage && !seo?.noindex) return keywords ? { keywords } : {};
  const defaults = storeHomeDefaults(store, locale, category);
  const title = seo.title || defaults.title;
  const description = seo.description || defaults.description;
  const image = seo.ogImage ? { url: getPublicUrl(seo.ogImage, "sellers") } : storeShareImage(store);
  return {
    ...(seo.title && {
      title: {
        absolute: seo.title.includes(store.displayName)
          ? seo.title
          : applyTitleTemplate(storeTitleTemplate(store.seo, store.displayName), seo.title),
      },
    }),
    ...(seo.description && { description: seo.description }),
    openGraph: {
      type: "website",
      url: storeAlternates(store, locale, "").canonical,
      siteName: store.displayName,
      ...ogLocaleField(locale),
      title,
      description,
      ...(image && { images: [ogImage(image)] }),
    },
    twitter: storeTwitter(store, image),
    ...(seo.noindex && { robots: STORE_NOINDEX }),
    ...(keywords && { keywords }),
  };
}

/**
 * Search Console and Meta domain verification tags. Each token is checked
 * against its pattern again here, so a bad stored value renders nothing.
 */
function storeVerification(seo: StoreSeo): Metadata["verification"] | undefined {
  const google = seo.googleSiteVerification;
  const facebook = seo.facebookDomainVerification;
  const hasGoogle = Boolean(google && GOOGLE_SITE_VERIFICATION_RE.test(google));
  const hasFacebook = Boolean(facebook && FACEBOOK_DOMAIN_VERIFICATION_RE.test(facebook));
  if (!hasGoogle && !hasFacebook) return undefined;
  return {
    ...(hasGoogle && { google: google! }),
    ...(hasFacebook && { other: { "facebook-domain-verification": facebook! } }),
  };
}
