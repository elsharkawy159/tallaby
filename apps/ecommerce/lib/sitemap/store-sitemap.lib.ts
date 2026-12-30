/**
 * Store-host sitemap building blocks (PLAN.md §10.4, P5-04). Pure, like
 * sitemap.lib.ts, whose URL, hreflang and XML rules it reuses: a store host
 * serves the same locales the same way ("as-needed"), with the store's
 * default language unprefixed (Arabic unless the store's default is English).
 */
import { isTemplatePage, type PageKind } from "@workspace/store-sections/config";
import {
  buildAlternates,
  buildProductEntries,
  dedupeEntries,
  isValidSlug,
  sharedPathEntries,
  SITEMAP_LOCALES,
  type ChangeFrequency,
  type ProductTranslationRow,
  type SitemapEntry,
  type SitemapLocale,
} from "./sitemap.lib";

/** A published builder page of the store (from the published snapshot only). */
export interface StoreSitemapPage {
  slug: string;
  isHome: boolean;
  /** "product": the store's product page template, never a URL of its own. */
  kind?: PageKind;
  seo?: { noindex?: boolean };
}

/**
 * An extra public URL of the store, from a registered provider (blog posts,
 * CMS items; see STORE_SITEMAP_URL_PROVIDERS). `path` is relative to the
 * locale root, e.g. "/blog/summer-sale", and exists in both locales.
 */
export interface StoreSitemapUrl {
  path: string;
  lastModified: string | null;
  changeFrequency?: ChangeFrequency;
  priority?: number;
  /** Display name for the HTML sitemap; never written to the XML. */
  label?: string | null;
}

export interface StoreSitemapInput {
  /** Canonical origin: the custom domain when live, else the subdomain. */
  baseUrl: string;
  /** False for a store with no visible products or indexing switched off. */
  indexable: boolean;
  pages: StoreSitemapPage[];
  /** Translation rows of the store's visible, active products. */
  products: ProductTranslationRow[];
  extra?: StoreSitemapUrl[];
  /** The store has a /products page (a builder site); without one it sends shoppers home. */
  catalogPage?: boolean;
  /** Store category keys, each a landing page at /products?category=. */
  categoryKeys?: string[];
  /** Each category's lastmod: the latest `updated_at` of its products. */
  categoryLastModified?: Readonly<Record<string, string | null | undefined>>;
  /**
   * The store's brands with products (owner, 2026-12-02): each a landing page at
   * /products?brand=, and together the /brands page. With a catalog page only.
   */
  brands?: readonly { key: string; lastModified: string | null }[];
  /** When the live builder site was published: the lastmod of its pages (and part of the home's). */
  publishedAt?: string | null;
  /**
   * The languages the store routes (`storeIndexLocales` with its ready extra
   * languages, F-144a); Arabic and English when not given. A product is
   * listed in a language only with a real translation row in it.
   */
  locales?: readonly SitemapLocale[];
  /** The store's default language: its URLs carry no prefix, and it is the x-default. Arabic when not given. */
  defaultLocale?: SitemapLocale;
}

/** Only the store's languages, each entry's hreflang included. */
function inLocales(entries: SitemapEntry[], locales: readonly SitemapLocale[], defaultLocale?: SitemapLocale): SitemapEntry[] {
  return entries
    .filter((entry) => locales.includes(entry.locale))
    .map((entry) => {
      const urls = Object.fromEntries(locales.flatMap((l) => (entry.alternates[l] ? [[l, entry.alternates[l]]] : [])));
      return { ...entry, alternates: Object.keys(urls).length > 1 ? buildAlternates(urls, "", defaultLocale) : {} };
    });
}

/** The latest of some ISO timestamps, as given; null when none parses. */
function latestOf(times: readonly (string | null | undefined)[]): string | null {
  let latest: string | null = null;
  for (const time of times) {
    if (time && Number.isFinite(Date.parse(time)) && (!latest || Date.parse(time) > Date.parse(latest))) latest = time;
  }
  return latest;
}

/** One or more lowercase path segments, nothing that could leave the host. */
const SAFE_PATH = /^(?:\/[a-z0-9][a-z0-9-]*){1,4}$/;

/**
 * Every indexable URL of one store: home, published builder pages (except
 * the home page, which is "/", the product page template, and pages marked noindex), the catalog
 * page and its categories, the brands page and its brands, the store's own products, then provider URLs. Nothing at all for a store kept out of
 * search, so the sitemap never contradicts the pages' `noindex`.
 */
export function buildStoreSitemapEntries(input: StoreSitemapInput): SitemapEntry[] {
  if (!input.indexable) return [];
  const { baseUrl, defaultLocale } = input;
  // Arabic and English in their usual order (then filtered to the store's), then its other routed languages.
  const locales: readonly SitemapLocale[] = [
    ...SITEMAP_LOCALES,
    ...(input.locales ?? []).filter((l) => !(SITEMAP_LOCALES as readonly string[]).includes(l)),
  ];
  const page = (path: string, fields: Pick<SitemapEntry, "lastModified" | "changeFrequency" | "priority">, label: string | null = null) =>
    sharedPathEntries(baseUrl, path, { type: "page", ...fields }, () => label, defaultLocale, locales);

  const publishedAt = input.publishedAt ?? null;
  // The catalog changes with its newest product; the home shows products and the published site.
  const latestProduct = latestOf(input.products.map((row) => row.updatedAt));
  const homeModified = latestOf([publishedAt, latestProduct]);

  const pageEntries = input.pages
    .filter((p) => !p.isHome && !isTemplatePage(p) && !p.seo?.noindex && isValidSlug(p.slug) && SAFE_PATH.test(`/${p.slug}`))
    .flatMap((p) => page(`/${p.slug}`, { lastModified: publishedAt, changeFrequency: "weekly", priority: 0.6 }));

  const extraEntries = (input.extra ?? [])
    .filter((u) => SAFE_PATH.test(u.path))
    .flatMap((u) =>
      page(
        u.path,
        { lastModified: u.lastModified, changeFrequency: u.changeFrequency ?? "weekly", priority: u.priority ?? 0.5 },
        u.label ?? null,
      ),
    );

  const catalogEntries = input.catalogPage
    ? [
        ...page("/products", { lastModified: latestProduct, changeFrequency: "daily", priority: 0.8 }),
        ...(input.categoryKeys ?? []).flatMap((key) =>
          page(`/products?category=${encodeURIComponent(key)}`, {
            lastModified: input.categoryLastModified?.[key] ?? null,
            changeFrequency: "weekly",
            priority: 0.7,
          }),
        ),
        ...(input.brands?.length
          ? page("/brands", { lastModified: latestOf(input.brands.map((b) => b.lastModified)), changeFrequency: "weekly", priority: 0.6 })
          : []),
        ...(input.brands ?? []).flatMap((brand) =>
          page(`/products?brand=${encodeURIComponent(brand.key)}`, {
            lastModified: brand.lastModified,
            changeFrequency: "weekly",
            priority: 0.6,
          }),
        ),
      ]
    : [];

  const { entries } = dedupeEntries([
    ...page("", { lastModified: homeModified, changeFrequency: "daily", priority: 1 }),
    ...pageEntries,
    ...catalogEntries,
    ...buildProductEntries(baseUrl, input.products, defaultLocale, locales).entries,
    ...extraEntries,
  ]);
  return input.locales ? inLocales(entries, input.locales, defaultLocale) : entries;
}
