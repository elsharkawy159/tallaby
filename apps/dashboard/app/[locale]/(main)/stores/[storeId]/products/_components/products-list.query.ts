import {
  and,
  asc,
  categories,
  db,
  desc,
  eq,
  exists,
  ilike,
  inArray,
  isNull,
  or,
  productTranslations,
  products,
  sellerProductCategories,
  sql,
} from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { parsePriceJson } from "@workspace/lib";
import { categoryBranchIds } from "@workspace/lib/store-sites/category-tree/server";
import { taxonomyInStore, type TaxonomyScope } from "@workspace/lib/stores/scope/server";
import { productMissingWeight } from "@workspace/lib/products/weight/server";
import { richTextToPlainText } from "@workspace/tiptap/plain-text";
import { buildCategoryOptions, parseCategoryFilter, type ProductsCategoryOption } from "./product-category-filter.lib";
import {
  LOW_STOCK_THRESHOLD,
  PRODUCTS_TABS,
  likePattern,
  type ProductsListFilters,
  type ProductsSort,
  type ProductsTab,
} from "./products-view.lib";
import { weightToGrams } from "@workspace/lib/shipping/weight";
import type { ExportProduct } from "@/lib/product-excel";
import type { VendorProduct } from "./vendor-products.section";

/**
 * The seller products list, on the server (ROADMAP.md F-43a). Every query is
 * scoped to the session seller's id passed in by the caller and leaves out
 * Trash (0123). Each read also takes the URL store's `inStore` condition
 * (`productInStore(…, managed)`, F-87c slice 2): before the catalog split that
 * is still the whole account catalog, after it the store's own products.
 */

export type ListFilters = Pick<ProductsListFilters, "tab" | "q" | "category" | "sort">;
export type { ProductsCategoryOption };

/** The seller's live products; with `inStore` (`productInStore(…, managed)`, F-87c), that store's only. */
const baseConditions = (sellerId: string, inStore?: SQL) => [eq(products.sellerId, sellerId), isNull(products.deletedAt), inStore];

/** The same tab rules as stockLevel(): out at 0 or below, low under the threshold. Unlimited stock (0138) is neither. */
function tabCondition(tab: ProductsTab): SQL | undefined {
  switch (tab) {
    case "published":
      return eq(products.status, "active");
    case "draft":
      return sql`${products.status} <> 'active'`;
    case "lowStock":
      return sql`${products.trackStock} AND ${products.quantity} > 0 AND ${products.quantity} < ${LOW_STOCK_THRESHOLD}`;
    case "outOfStock":
      return sql`${products.trackStock} AND ${products.quantity} <= 0`;
    case "bundles":
      // F-07f (0188). A bundle never tracks stock itself, so it is in neither stock tab.
      return eq(products.isBundle, true);
    case "noWeight":
      // F-150f: physical products with no weight of their own (the store default weight is used for them).
      return productMissingWeight;
    default:
      return undefined;
  }
}

function filterConditions(sellerId: string, inStore: SQL | undefined, filters: ListFilters): SQL {
  const conditions: (SQL | undefined)[] = [...baseConditions(sellerId, inStore), tabCondition(filters.tab)];
  // Mirrors the Category column (product-category-filter.lib.ts). The rows are
  // already this seller's and this store's, so a foreign id just matches nothing.
  const category = parseCategoryFilter(filters.category);
  if (category?.kind === "store") {
    // The category and everything inside it (0171, 0201).
    conditions.push(inArray(products.sellerCategoryId, categoryBranchIds(category.id)));
  } else if (category?.kind === "tallaby") {
    conditions.push(eq(products.categoryId, category.id), isNull(products.sellerCategoryId));
  }
  if (filters.q) {
    const pattern = likePattern(filters.q);
    // A title in either language, or the SKU.
    conditions.push(
      or(
        ilike(products.sku, pattern),
        exists(
          db
            .select({ one: sql`1` })
            .from(productTranslations)
            .where(and(eq(productTranslations.productId, products.id), ilike(productTranslations.title, pattern))),
        ),
      ),
    );
  }
  return and(...conditions)!;
}

const numericOrNull = (text: SQL) => sql`CASE WHEN ${text} ~ '^-?[0-9]+(\\.[0-9]+)?$' THEN (${text})::numeric END`;

/** The price a buyer pays, read the way parsePriceJson reads products.price. */
const buyerPrice = sql`COALESCE(CASE jsonb_typeof(${products.price})
  WHEN 'object' THEN COALESCE(
    ${numericOrNull(sql`${products.price}->>'final'`)},
    ${numericOrNull(sql`${products.price}->>'current'`)},
    ${numericOrNull(sql`${products.price}->>'list'`)},
    ${numericOrNull(sql`${products.price}->>'base'`)}
  )
  WHEN 'number' THEN (${products.price}#>>'{}')::numeric
  WHEN 'string' THEN ${numericOrNull(sql`${products.price}#>>'{}'`)}
END, 0)`;

function sortOrder(sort: ProductsSort, locale: string): SQL[] {
  // created_at can repeat (bulk imports), so the id keeps paging stable.
  const newest = [sql`${products.createdAt} DESC NULLS LAST`, desc(products.id)];
  switch (sort) {
    case "priceAsc":
      return [asc(buyerPrice), ...newest];
    case "priceDesc":
      return [desc(buyerPrice), ...newest];
    case "stockAsc":
      // Unlimited stock (0138) has no count: last.
      return [sql`CASE WHEN ${products.trackStock} THEN ${products.quantity} END ASC NULLS LAST`, ...newest];
    case "name": {
      // The title the list shows: this language first, then the other one.
      const language = locale.startsWith("ar") ? "ar" : "en";
      const title = sql`(
        SELECT t.title FROM ${productTranslations} t
        WHERE t.product_id = ${products.id}
        ORDER BY (t.locale = ${language}) DESC
        LIMIT 1
      )`;
      return [sql`${title} ASC NULLS LAST`, ...newest];
    }
    default:
      return newest;
  }
}

type LoadedProduct = Awaited<ReturnType<typeof loadProductsByIds>>[number];

async function loadProductsByIds(sellerId: string, inStore: SQL | undefined, ids: string[]) {
  if (ids.length === 0) return [];
  return db.query.products.findMany({
    where: and(inArray(products.id, ids), ...baseConditions(sellerId, inStore)),
    columns: {
      id: true,
      sku: true,
      images: true,
      status: true,
      condition: true,
      isFeatured: true,
      quantity: true,
      trackStock: true,
      isBundle: true,
      price: true,
      averageRating: true,
      reviewCount: true,
    },
    with: {
      brand: { columns: { name: true } },
      category: { columns: { name: true, nameAr: true } },
      sellerCategory: { columns: { name: true, nameAr: true } },
      productTranslations: {
        columns: { locale: true, title: true, slug: true },
      },
    },
  });
}

function toVendorProduct(p: LoadedProduct, isArabic: boolean): Omit<VendorProduct, "storeUrl"> {
  const translations: { locale: string; title: string; slug?: string | null }[] =
    p.productTranslations ?? [];
  const en = translations.find((t) => t.locale === "en");
  const ar = translations.find((t) => t.locale === "ar");
  // Name, description and category follow the dashboard language, falling back
  // to the other language when the product has only one.
  const [preferred, fallback] = isArabic ? [ar, en] : [en, ar];
  const slug = (en?.slug ?? ar?.slug ?? "").trim() || null;
  // `products.price` is jsonb; parsePriceJson normalises it like the storefront.
  const price = parsePriceJson(p.price);
  return {
    id: p.id,
    title: preferred?.title || fallback?.title || "",
    slug,
    sku: p.sku,
    images: Array.isArray(p.images) ? (p.images as string[]) : [],
    status: p.status ?? "pending",
    condition: p.condition ?? null,
    isFeatured: p.isFeatured ?? false,
    quantity: Number(p.quantity) || 0,
    trackStock: p.trackStock,
    isBundle: p.isBundle,
    basePrice: price.base,
    salePrice: price.final,
    brand: p.brand ? { name: p.brand.name } : null,
    // The store's own category. `products.category_id` (Tallaby's) is picked
    // without asking when a store category has no close match, often a far-off
    // catch-all such as "Other Pet Supplies", so it shows only with no store category.
    category: categoryLabel(p.sellerCategory ?? p.category, isArabic),
    averageRating: p.averageRating ?? null,
    reviewCount: p.reviewCount ?? 0,
  };
}

function categoryLabel(category: { name: string | null; nameAr: string | null } | null | undefined, isArabic: boolean) {
  if (!category) return null;
  return { name: (isArabic ? category.nameAr || category.name : category.name || category.nameAr) ?? null };
}

/** Ids in list order, for one page or (no paging) for every filtered product. */
async function selectIds(
  sellerId: string,
  inStore: SQL | undefined,
  filters: ListFilters,
  locale: string,
  paging?: { limit: number; offset: number },
): Promise<string[]> {
  const query = db
    .select({ id: products.id })
    .from(products)
    .where(filterConditions(sellerId, inStore, filters))
    .orderBy(...sortOrder(filters.sort, locale))
    .$dynamic();
  const rows = await (paging ? query.limit(paging.limit).offset(paging.offset) : query);
  return rows.map((r) => r.id);
}

async function loadInOrder(sellerId: string, inStore: SQL | undefined, ids: string[], locale: string) {
  const rows = await loadProductsByIds(sellerId, inStore, ids);
  const byId = new Map(rows.map((p) => [p.id, p]));
  const isArabic = locale.startsWith("ar");
  return ids.flatMap((id) => {
    const row = byId.get(id);
    return row ? [toVendorProduct(row, isArabic)] : [];
  });
}

/** One page of the list, its filtered total, and the page actually used. */
export async function listSellerProductsPage(sellerId: string, inStore: SQL | undefined, filters: ProductsListFilters, locale: string) {
  const pageIds = (page: number) =>
    selectIds(sellerId, inStore, filters, locale, { limit: filters.size, offset: (page - 1) * filters.size });
  // The count and the requested page's ids run together: the page is almost
  // always in range, so this saves a round trip.
  const [countRows, requestedIds] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(filterConditions(sellerId, inStore, filters)),
    pageIds(filters.page),
  ]);
  const total = countRows[0]?.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / filters.size));
  // A deleted last row or an old link can point past the end: read the last page instead.
  const page = Math.min(filters.page, pages);
  const ids = page === filters.page ? requestedIds : await pageIds(page);
  return { products: await loadInOrder(sellerId, inStore, ids, locale), total, page, pages };
}

/** Every filtered product with its texts and variants: the Excel export. */
export async function listSellerProductsForExport(sellerId: string, inStore: SQL | undefined, filters: ListFilters, locale: string): Promise<ExportProduct[]> {
  const ids = await selectIds(sellerId, inStore, filters, locale);
  if (ids.length === 0) return [];
  const rows = await db.query.products.findMany({
    where: and(inArray(products.id, ids), ...baseConditions(sellerId, inStore)),
    columns: { id: true, sku: true, images: true, status: true, condition: true, quantity: true, trackStock: true, price: true, dimensions: true },
    with: {
      brand: { columns: { name: true } },
      sellerBrand: { columns: { name: true, nameAr: true } },
      category: { columns: { name: true, nameAr: true } },
      sellerCategory: { columns: { name: true, nameAr: true } },
      productTranslations: { columns: { locale: true, title: true, description: true, metaTitle: true, metaDescription: true } },
      productVariants: { columns: { position: true, stock: true, option1: true, option2: true, option3: true, localized: true, price: true } },
    },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  const isArabic = locale.startsWith("ar");
  return ids.flatMap((id) => {
    const p = byId.get(id);
    if (!p) return [];
    const text = (language: "ar" | "en") => p.productTranslations.find((t) => t.locale === language);
    const [preferred, fallback] = isArabic ? [text("ar"), text("en")] : [text("en"), text("ar")];
    const price = parsePriceJson(p.price);
    const dimensions = p.dimensions as { weight?: unknown; weightUnit?: unknown } | null;
    return [
      {
        title: { ar: text("ar")?.title ?? "", en: text("en")?.title ?? "" },
        description: { ar: richTextToPlainText(text("ar")?.description), en: richTextToPlainText(text("en")?.description) },
        seo: { title: preferred?.metaTitle || fallback?.metaTitle || "", description: preferred?.metaDescription || fallback?.metaDescription || "" },
        sku: p.sku,
        category: categoryLabel(p.sellerCategory ?? p.category, isArabic)?.name ?? null,
        brand: categoryLabel(p.sellerBrand ?? (p.brand && { name: p.brand.name, nameAr: null }), isArabic)?.name ?? null,
        images: Array.isArray(p.images) ? (p.images as string[]) : [],
        status: p.status ?? "pending",
        condition: p.condition,
        quantity: Number(p.quantity) || 0,
        trackStock: p.trackStock,
        price: Number(price.list ?? price.base) || null,
        salePrice: Number(price.final) || null,
        weightGrams: weightToGrams(dimensions?.weight, dimensions?.weightUnit),
        variants: p.productVariants.map((variant) => {
          const own = parsePriceJson(variant.price);
          return { ...variant, price: Number(own.list ?? own.base) || null, salePrice: Number(own.final) || null };
        }),
      },
    ];
  });
}

/** Every filtered product id: "select all" and "update from Excel". */
export function listSellerProductIds(sellerId: string, inStore: SQL | undefined, filters: ListFilters, locale: string) {
  return selectIds(sellerId, inStore, filters, locale);
}

/** Tab counts ignore the search and category, as the tabs always have. */
export async function countSellerProductsByTab(sellerId: string, inStore: SQL | undefined): Promise<Record<ProductsTab, number>> {
  const [row] = await db
    .select({
      all: sql<number>`count(*)::int`,
      published: sql<number>`count(*) FILTER (WHERE ${tabCondition("published")})::int`,
      draft: sql<number>`count(*) FILTER (WHERE ${tabCondition("draft")})::int`,
      lowStock: sql<number>`count(*) FILTER (WHERE ${tabCondition("lowStock")})::int`,
      outOfStock: sql<number>`count(*) FILTER (WHERE ${tabCondition("outOfStock")})::int`,
      bundles: sql<number>`count(*) FILTER (WHERE ${tabCondition("bundles")})::int`,
      noWeight: sql<number>`count(*) FILTER (WHERE ${tabCondition("noWeight")})::int`,
    })
    .from(products)
    .where(and(...baseConditions(sellerId, inStore)));
  return Object.fromEntries(PRODUCTS_TABS.map((tab) => [tab, row?.[tab] ?? 0])) as Record<ProductsTab, number>;
}

/**
 * The category filter's options (product-category-filter.lib.ts): every store
 * category of the store (`taxonomyInStore`: the seller's list before the
 * catalog split, the store's after it), as on Products › Categories, plus the
 * Tallaby categories the Category column shows for the store's products that
 * have no store category. Two queries, run together.
 */
export async function listSellerProductCategories(
  scope: TaxonomyScope,
  inStore: SQL | undefined,
  locale: string,
): Promise<ProductsCategoryOption[]> {
  const [storeRows, tallabyRows] = await Promise.all([
    db
      .select({
        id: sellerProductCategories.id,
        parentId: sellerProductCategories.parentId,
        name: sellerProductCategories.name,
        nameAr: sellerProductCategories.nameAr,
      })
      .from(sellerProductCategories)
      .where(taxonomyInStore(sellerProductCategories, scope)),
    db
      .selectDistinct({ id: categories.id, name: categories.name, nameAr: categories.nameAr })
      .from(products)
      .innerJoin(categories, eq(categories.id, products.categoryId))
      .where(and(...baseConditions(scope.sellerId, inStore), isNull(products.sellerCategoryId))),
  ]);
  return buildCategoryOptions(storeRows, tallabyRows, locale);
}

/** Id and status of the seller's own products among these ids. Others are dropped. */
/** The statuses of the given ids that are the seller's, not in Trash, and in the store (`inStore`, F-87c). */
export async function loadOwnProductStatuses(sellerId: string, ids: string[], inStore: SQL) {
  if (ids.length === 0) return [];
  return db
    .select({ id: products.id, status: products.status })
    .from(products)
    .where(and(inArray(products.id, ids), ...baseConditions(sellerId, inStore)));
}
