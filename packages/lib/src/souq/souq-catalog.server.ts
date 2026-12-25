/**
 * Tallaby Souq's public catalog reads (docs/plans/souq-marketplace.md §4, §10;
 * ROADMAP.md F-118b). One catalog across sellers: every read is cached under
 * `souq:catalog` with a short TTL and returns public fields only (what the
 * store's own website already shows). Never cache carts or anything per buyer.
 */
import { categoryTags, createCachedQuery, souqTags } from "@workspace/cache";
import type { SQL } from "drizzle-orm";
import { asc, categories, db, sql } from "@workspace/db";
import { createTtlMemo, SETTINGS_MEMO_TTL_MS } from "../utils/ttl-memo.server";
import { buildSouqCategoryTree } from "./souq-categories.lib";
import { SOUQ_MAX_PAGE } from "./souq-query.lib";
import {
  souqCountSql,
  souqFacetsSql,
  souqListingSql,
  souqProductRefSql,
  souqCategoryStatsSql,
  souqStoreCategoryPhotosSql,
  souqStoreShowcaseSql,
  souqStoresSql,
  type SouqScope,
} from "./souq-sql.server";
import type { SouqCategoryFirstPhoto, SouqCategoryNode, SouqQuery, SouqTaxonomyRow } from "./souq.types";

export type { SouqScope };

export const SOUQ_PAGE_SIZE = 24;
const TTL = 300;

export type SouqProductCard = {
  id: string;
  storeId: string;
  storeName: string;
  storeSubdomain: string;
  /** The page locale's slug and name, falling back to the other locale. */
  slug: string;
  name: string;
  /** First entry of products.images (a string, or an object's url). */
  imageKey: string | null;
  price: number;
  listPrice: number | null;
  discountPercent: number | null;
  rating: number | null;
  reviewCount: number;
  inStock: boolean;
  /**
   * The card's add button can hand it straight to the store's cart (F-118e,
   * `souqQuickAddSql`): no choice to make. Missing (older cached cards) = false.
   */
  quickAdd?: boolean;
  createdAt: string;
  /**
   * Orders of this product in the last 30 days (real, not cancelled; the
   * best-selling sort's count). Exact here; the card shows it only from 10 up,
   * rounded down (design proposal §6, owner O4).
   */
  orderCount30d: number;
};

export type SouqListing = { items: SouqProductCard[]; total: number; page: number; pageCount: number };

export type SouqFacets = {
  categories: { id: string; count: number }[];
  stores: { subdomain: string; name: string; count: number }[];
  priceRange: { min: number; max: number } | null;
  onSaleCount: number;
  inStockCount: number;
  rating4Count: number;
  rating3Count: number;
};

export type SouqStore = {
  id: string;
  name: string;
  subdomain: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  description: string | null;
  customDomain: string | null;
  /** The store's own default language, for links to its pages. */
  defaultLocale: "ar" | "en";
  productCount: number;
  /** ISO time the store was created on Tallaby («على طلبي منذ …»); "" when unknown. */
  createdAt: string;
};

/** One store's stores-index extras (`getSouqStoreShowcase`). */
export type SouqStoreShowcase = {
  storeId: string;
  /** Newest listed products with a usable photo, newest first (at most 3). */
  thumbs: { productId: string; imageKey: string }[];
  /** Platform categories of its listed products, for the department filter. */
  categoryIds: string[];
};

type Row = Record<string, unknown>;

async function rows(query: SQL): Promise<Row[]> {
  return Array.from((await db.execute(query)) as Iterable<Row>);
}

const num = (value: unknown): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
};
const numOrNull = (value: unknown): number | null => (value == null ? null : num(value));
const str = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value : null);
const iso = (value: unknown): string =>
  value instanceof Date ? value.toISOString() : typeof value === "string" ? value : "";

const sourcesMemo = createTtlMemo<"souq", { products: boolean; stores: boolean; snapshot: boolean }>(SETTINGS_MEMO_TTL_MS);

/**
 * What the catalog can read: which of migration 0195's tables exist
 * (`souq_product_exclusions`, `souq_store_exclusions`; a missing table hides
 * nothing), and whether 0218's listing snapshot was written in the last 30
 * minutes. Without it the catalog works the list out itself, slower but right.
 *
 * Kept in this process's memory for a minute and asked only inside the cached
 * queries, never as a cached query of its own: a build bakes that answer into
 * its prerendered pages, and one that ran before the first snapshot kept half
 * of the live queries on the slow path (2026-12-25).
 */
function souqSources(): Promise<{ products: boolean; stores: boolean; snapshot: boolean }> {
  return sourcesMemo.get("souq", async () => {
    const [row] = await rows(sql`SELECT
      to_regclass('public.souq_listing_refresh') IS NOT NULL AS snapshot,
      to_regclass('public.souq_product_exclusions') IS NOT NULL AS products,
      to_regclass('public.souq_store_exclusions') IS NOT NULL AS stores`);
    const [fresh] =
      row?.snapshot === true
        ? await rows(sql`SELECT 1 AS ok FROM souq_listing_refresh WHERE refreshed_at > now() - interval '30 minutes'`)
        : [];
    return { products: row?.products === true, stores: row?.stores === true, snapshot: fresh !== undefined };
  });
}

/** Forgets the answer above (tests). */
export function clearSouqSources(): void {
  sourcesMemo.clear();
}

/** Drops absent scope keys so equal scopes share one cache key. */
function cleanScope(scope: SouqScope): SouqScope {
  const out: SouqScope = {};
  if (scope.categoryIds) out.categoryIds = [...new Set(scope.categoryIds)].sort();
  if (scope.storeId) out.storeId = scope.storeId;
  if (scope.dealsOnly) out.dealsOnly = true;
  return out;
}

function toCard(row: Row, locale: "ar" | "en"): SouqProductCard {
  const [first, second] = locale === "ar" ? ["ar", "en"] : ["en", "ar"];
  const price = num(row.final_price);
  const listPrice = numOrNull(row.list_price);
  return {
    id: String(row.id),
    storeId: String(row.store_id),
    storeName: String(row.store_name ?? ""),
    storeSubdomain: String(row.store_subdomain ?? ""),
    slug: str(row[`slug_${first}`]) ?? str(row[`slug_${second}`]) ?? String(row.id),
    name: str(row[`title_${first}`]) ?? str(row[`title_${second}`]) ?? "",
    imageKey: str(row.image_key),
    price,
    listPrice,
    discountPercent: listPrice != null && listPrice > 0 ? Math.round(((listPrice - price) / listPrice) * 100) : null,
    rating: numOrNull(row.average_rating),
    reviewCount: num(row.review_count),
    inStock: row.in_stock === true,
    quickAdd: row.quick_add === true,
    createdAt: iso(row.created_at),
    orderCount30d: num(row.order_count_30d),
  };
}

const cachedListing = createCachedQuery<[SouqQuery, SouqScope, "ar" | "en"], SouqListing>({
  // v2: cards carry orderCount30d (C1, 2026-12-02); v1 entries lack it.
  // v3: cards carry quickAdd (F-118e, 2026-12-02).
  name: "souq:listing:v3",
  ttl: TTL,
  tags: () => [souqTags.catalog()],
  query: async (query: SouqQuery, scope: SouqScope, locale: "ar" | "en"): Promise<SouqListing> => {
    const exclusions = await souqSources();
    const page = Math.min(Math.max(1, Math.trunc(query.page) || 1), SOUQ_MAX_PAGE);
    const offset = (page - 1) * SOUQ_PAGE_SIZE;
    const found = await rows(souqListingSql({ query, scope, locale, exclusions, limit: SOUQ_PAGE_SIZE, offset }));
    let total = found.length > 0 ? num(found[0]!.total) : 0;
    if (found.length === 0 && offset > 0) {
      const [row] = await rows(souqCountSql({ query, scope, exclusions }));
      total = num(row?.total);
    }
    return {
      items: found.map((row) => toCard(row, locale)),
      total,
      page,
      pageCount: Math.min(Math.max(1, Math.ceil(total / SOUQ_PAGE_SIZE)), SOUQ_MAX_PAGE),
    };
  },
});

/** One page of product cards for a query in a scope (home, category, deals, store, search). */
export async function getSouqListing(query: SouqQuery, scope: SouqScope, locale: "ar" | "en"): Promise<SouqListing> {
  // `dept` only picks the scope (search page), which is already in the key.
  return cachedListing({ ...query, dept: null }, cleanScope(scope), locale);
}

/** Facets depend on scope + `q` only, so the other filters stay out of the key too. */
const FACETS_BASE_QUERY: SouqQuery = {
  q: null,
  dept: null,
  stores: [],
  priceMin: null,
  priceMax: null,
  minRating: null,
  onSale: false,
  inStock: false,
  sort: "relevance",
  page: 1,
};

const cachedFacets = createCachedQuery<[string | null, SouqScope], SouqFacets>({
  name: "souq:facets:v1",
  ttl: TTL,
  tags: () => [souqTags.catalog()],
  query: async (q: string | null, scope: SouqScope): Promise<SouqFacets> => {
    const exclusions = await souqSources();
    const [row] = await rows(
      souqFacetsSql({ query: { ...FACETS_BASE_QUERY, q }, scope, exclusions }),
    );
    const parse = <T,>(value: unknown): T[] =>
      Array.isArray(value) ? (value as T[]) : typeof value === "string" ? (JSON.parse(value) as T[]) : [];
    const cats = parse<{ id: string; count: unknown }>(row?.categories);
    const stores = parse<{ subdomain: string; name: string; count: unknown }>(row?.stores);
    const min = numOrNull(row?.price_min);
    const max = numOrNull(row?.price_max);
    return {
      categories: cats.map((c) => ({ id: String(c.id), count: num(c.count) })),
      stores: stores.map((s) => ({ subdomain: String(s.subdomain), name: String(s.name), count: num(s.count) })),
      priceRange: min != null && max != null ? { min, max } : null,
      onSaleCount: num(row?.on_sale),
      inStockCount: num(row?.in_stock),
      rating4Count: num(row?.rating4),
      rating3Count: num(row?.rating3),
    };
  },
});

/** Filter counts for a scope and search, ignoring the shopper's other filters. */
export async function getSouqFacets(query: SouqQuery, scope: SouqScope): Promise<SouqFacets> {
  return cachedFacets(query.q, cleanScope(scope));
}

/** The platform category rows (names, slugs, tree); purged by Admin category edits. */
const cachedTaxonomy = createCachedQuery({
  name: "souq:taxonomy:v1",
  ttl: TTL,
  tags: () => [souqTags.catalog(), categoryTags.taxonomy()],
  query: async (): Promise<SouqTaxonomyRow[]> => {
    const found = await db
      .select({
        id: categories.id,
        parentId: categories.parentId,
        slug: categories.slug,
        name: categories.name,
        nameAr: categories.nameAr,
        imageUrl: categories.imageUrl,
      })
      .from(categories)
      .orderBy(asc(categories.id));
    return found.flatMap((row) => (row.slug ? [{ ...row, slug: row.slug }] : []));
  },
});

type CategoryStat = { id: string; count: number; firstPhoto: SouqCategoryFirstPhoto | null };

const cachedCategoryStats = createCachedQuery<[], CategoryStat[]>({
  // Was souq:category-counts:v1 ([id, count] pairs); now with each category's first photo (C3, 2026-12-02).
  name: "souq:category-stats:v1",
  ttl: TTL,
  tags: () => [souqTags.catalog()],
  query: async (): Promise<CategoryStat[]> =>
    (await rows(souqCategoryStatsSql({ exclusions: await souqSources() }))).map((row) => {
      const imageKey = str(row.first_image_key);
      const createdAt = row.first_created_ms == null ? NaN : Number(row.first_created_ms);
      return {
        id: String(row.category_id),
        count: num(row.n),
        firstPhoto:
          imageKey && row.first_product_id != null
            ? {
                imageKey,
                // A product with no created_at sorts last, as NULLS LAST does in SQL.
                createdAt: Number.isFinite(createdAt) ? createdAt : Number.MAX_SAFE_INTEGER,
                productId: String(row.first_product_id),
              }
            : null,
      };
    }),
});

/**
 * The platform category tree, only categories with listed products (D10), each
 * with its photo (`image`: own image, else its subtree's first-added product).
 */
export async function getSouqCategoryTree(): Promise<SouqCategoryNode[]> {
  const [taxonomy, stats] = await Promise.all([cachedTaxonomy(), cachedCategoryStats()]);
  const counts = new Map(stats.map((s) => [s.id, s.count]));
  const photos = new Map(stats.flatMap((s) => (s.firstPhoto ? [[s.id, s.firstPhoto] as const] : [])));
  return buildSouqCategoryTree(taxonomy, counts, photos);
}

const cachedStoreCategoryPhotos = createCachedQuery<[string], ({ id: string } & SouqCategoryFirstPhoto)[]>({
  name: "souq:store-category-photos:v1",
  ttl: TTL,
  tags: () => [souqTags.catalog()],
  query: async (storeId: string) =>
    (await rows(souqStoreCategoryPhotosSql({ exclusions: await souqSources(), storeId }))).flatMap((row) => {
      const imageKey = str(row.first_image_key);
      if (!imageKey || row.first_product_id == null) return [];
      const createdAt = row.first_created_ms == null ? NaN : Number(row.first_created_ms);
      return [
        {
          id: String(row.category_id),
          imageKey,
          createdAt: Number.isFinite(createdAt) ? createdAt : Number.MAX_SAFE_INTEGER,
          productId: String(row.first_product_id),
        },
      ];
    }),
});

/**
 * A store's first-added listed product photo per direct category (one cached
 * query for the store), for the store page's category circles. Combine with
 * `souqSubtreePhoto`. Empty when the id is not a UUID.
 */
export async function getSouqStoreCategoryPhotos(storeId: string): Promise<Map<string, SouqCategoryFirstPhoto>> {
  if (!/^[0-9a-f-]{36}$/i.test(storeId)) return new Map();
  const found = await cachedStoreCategoryPhotos(storeId);
  return new Map(found.map(({ id, ...photo }) => [id, photo]));
}

function toStore(row: Row): SouqStore {
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    subdomain: String(row.subdomain ?? ""),
    logoUrl: str(row.logo_url),
    bannerUrl: str(row.banner_url),
    description: str(row.description),
    customDomain: str(row.custom_domain),
    defaultLocale: row.default_locale === "en" ? "en" : "ar",
    productCount: num(row.product_count),
    createdAt: iso(row.created_at),
  };
}

const cachedStores = createCachedQuery<[], SouqStore[]>({
  // v3: stores carry createdAt (C6, 2026-12-02).
  name: "souq:stores:v3",
  ttl: TTL,
  tags: () => [souqTags.catalog()],
  query: async (): Promise<SouqStore[]> =>
    (await rows(souqStoresSql({ exclusions: await souqSources() }))).map(toStore).filter((store) => store.productCount > 0),
});

/** Eligible stores that have at least one listed product, most products first. */
export async function getSouqStores(): Promise<SouqStore[]> {
  return cachedStores();
}

const cachedStoreBySubdomain = createCachedQuery<[string], SouqStore | null>({
  // v3: with createdAt (C6, 2026-12-02).
  name: "souq:store:v3",
  ttl: TTL,
  tags: () => [souqTags.catalog()],
  query: async (subdomain: string): Promise<SouqStore | null> => {
    const [row] = await rows(souqStoresSql({ exclusions: await souqSources(), subdomain }));
    return row ? toStore(row) : null;
  },
});

/** One eligible store by its subdomain (lowercased), or null when it isn't on Souq. */
export async function getSouqStoreBySubdomain(subdomain: string): Promise<SouqStore | null> {
  const clean = subdomain.trim().toLowerCase();
  if (!/^[a-z0-9-]{1,63}$/.test(clean)) return null;
  return cachedStoreBySubdomain(clean);
}

const parseJsonArray = <T,>(value: unknown): T[] => {
  if (Array.isArray(value)) return value as T[];
  if (typeof value !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
};

const cachedStoreShowcase = createCachedQuery<[], SouqStoreShowcase[]>({
  name: "souq:store-showcase:v1",
  ttl: TTL,
  tags: () => [souqTags.catalog()],
  query: async (): Promise<SouqStoreShowcase[]> =>
    (await rows(souqStoreShowcaseSql({ exclusions: await souqSources() }))).map((row) => ({
      storeId: String(row.store_id),
      thumbs: parseJsonArray<{ id?: unknown; key?: unknown } | null>(row.thumbs).flatMap((thumb) => {
        const imageKey = str(thumb?.key);
        return imageKey && thumb?.id != null ? [{ productId: String(thumb.id), imageKey }] : [];
      }),
      categoryIds: parseJsonArray<unknown>(row.category_ids).flatMap((id) => (id == null ? [] : [String(id)])),
    })),
});

/**
 * Every Souq store's product photos and categories, in one cached query for
 * all stores (the stores index, `/stores`): never a query per store.
 */
export async function getSouqStoreShowcase(): Promise<SouqStoreShowcase[]> {
  return cachedStoreShowcase();
}

/**
 * A Souq product page's product, server only: `sellerId` is for the store's own
 * product read (`getProductBySlug`) and is never sent to the client.
 */
export type SouqProductRef = {
  productId: string;
  storeId: string;
  sellerId: string;
  store: SouqStore;
  categoryId: string;
};

type ProductRefRow = { productId: string; storeId: string; sellerId: string; categoryId: string };

const cachedProductRef = createCachedQuery<[string, string, "ar" | "en"], ProductRefRow | null>({
  name: "souq:product-ref:v1",
  ttl: TTL,
  tags: () => [souqTags.catalog()],
  query: async (subdomain: string, slug: string, locale: "ar" | "en"): Promise<ProductRefRow | null> => {
    const [row] = await rows(souqProductRefSql({ exclusions: await souqSources(), subdomain, slug, locale }));
    if (!row) return null;
    return {
      productId: String(row.id),
      storeId: String(row.store_id),
      sellerId: String(row.seller_id),
      categoryId: String(row.category_id),
    };
  },
});

/**
 * The listed product at `/p/<subdomain>/<slug>` (docs/plans/souq-marketplace.md §6),
 * or null when the store isn't on Souq or the product isn't listed there (Trash,
 * draft, excluded, a split copy hidden by an older store's, another store's slug).
 */
export async function getSouqProductRef(subdomain: string, slug: string, locale: "ar" | "en"): Promise<SouqProductRef | null> {
  const cleanSlug = slug.trim();
  if (cleanSlug === "" || cleanSlug.length > 300) return null;
  const store = await getSouqStoreBySubdomain(subdomain);
  if (!store) return null;
  const ref = await cachedProductRef(store.subdomain, cleanSlug, locale);
  if (!ref || ref.storeId !== store.id) return null;
  return { ...ref, store };
}
