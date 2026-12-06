import { and, db, desc, eq, inArray, isNull, productTranslations, products, sql, stores } from "@workspace/db";
import { productShownInStore, type StoreCatalogScope } from "@workspace/lib/stores/scope/server";
import { readRenderSwitch as isSwitchOn } from "@/lib/stores/platform-switches.server";
import { parsePriceJson } from "@workspace/lib";
import { BLOG_FIELDS, cmsItemPath, cmsItemSummaryFields } from "@workspace/lib/cms";
import { listCmsCollections, listCmsItems } from "@workspace/lib/cms/server";
import { listStoreFormDefinitions } from "@workspace/lib/store-forms/server";
import {
  sellerBrandList,
  sellerCoupons,
  storeCategoryGroups,
  storeProductSales,
  storeReviewStats,
  storeReviews,
} from "@workspace/lib/store-sites/catalog-data";
import { BEST_SELLER_DAYS, TRENDING_DAYS } from "@workspace/lib/store-sites/catalog-data.lib";
import type {
  EditorBrand,
  EditorCatalogSnapshot,
  EditorCategory,
  EditorCoupon,
  EditorForm,
  EditorProduct,
  EditorReview,
  EditorStoreData,
} from "@workspace/store-editor/editor.dto";
import type { ContentItemSummary } from "@workspace/store-sections/render";

// The shapes moved to @workspace/store-editor; re-exported so existing imports keep working.
export type { EditorBrand, EditorCatalogSnapshot, EditorCategory, EditorCoupon, EditorForm, EditorProduct, EditorReview, EditorStoreData };

/**
 * Read-only data the editor canvas needs to preview commerce sections
 * (PLAN.md P4-06, P4-07): the active products this store can show (the
 * seller's, or the store's picks in selected catalog mode) and their categories. Loaded once per editor session; the canvas filters it locally.
 * Never cached (seller-specific editor data).
 */

/** The store's forms (checked against the session seller by the lib). Never cached. */
export async function loadEditorForms(sellerId: string, storeId: string): Promise<EditorForm[]> {
  const forms = await listStoreFormDefinitions(sellerId, storeId);
  return forms.map((f) => ({
    id: f.id,
    name: f.name,
    active: f.status === "active",
    form: { id: f.id, fields: f.fields, submitLabel: f.settings.submitLabel, successMessage: f.settings.successMessage },
  }));
}

const MAX_PRODUCTS = 300;

function publicImage(path: unknown, bucket: "products" | "categories" = "products"): string | null {
  if (typeof path !== "string" || !path.trim()) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}

/**
 * The store's published blog posts, newest first, for post lists on the
 * canvas (checked against the session seller by the lib). Never creates the
 * blog: a store without one simply has no posts yet.
 */
export async function loadEditorPosts(sellerId: string, storeId: string): Promise<ContentItemSummary[]> {
  const blog = (await listCmsCollections(sellerId, storeId))?.find((c) => c.kind === "blog");
  if (!blog) return [];
  const list = await listCmsItems(sellerId, storeId, blog.id, { state: "published", limit: 24 });
  return (list?.items ?? []).map((item) => {
    const summary = cmsItemSummaryFields(BLOG_FIELDS, item.data);
    return {
      id: item.id,
      title: summary.title || item.slug,
      href: cmsItemPath(blog.slug, item.slug),
      excerpt: summary.excerpt ?? (item.seo.description || null),
      image: summary.image,
      publishedAt: item.publishedAt,
      tags: summary.tags,
    };
  });
}

/**
 * One load of the store data for the editor: the products, categories and
 * reviews this store shows (`productInStore`, scope `shown`), as its storefront
 * would (F-87c). The store must already be checked against the session.
 */
export async function loadEditorSnapshot(sellerId: string, storeId: string): Promise<EditorCatalogSnapshot> {
  const catalog: StoreCatalogScope = { storeId, catalogSplit: await isSwitchOn("stores_catalog_split") };
  const postsFailed: EditorStoreData["failed"] = [];
  const [products, forms, extra, posts] = await Promise.all([
    loadEditorCatalog(sellerId, catalog, { salesStoreId: storeId }),
    loadEditorForms(sellerId, storeId),
    loadEditorStoreData(sellerId, catalog),
    attempt("posts", postsFailed, () => loadEditorPosts(sellerId, storeId)),
  ]);
  return {
    products: products.products,
    categories: products.categories,
    forms,
    posts,
    ...extra,
    failed: [...extra.failed, ...postsFailed, ...(products.salesFailed ? (["sales"] as const) : [])],
  };
}

/**
 * The store's logo now (path or URL; null = none), for the editor's refresh:
 * a logo set in Website › Design in another tab shows on the canvas when the
 * seller comes back. Scoped to the session seller's store.
 */
export async function loadEditorLogo(sellerId: string, storeId: string): Promise<string | null> {
  const [row] = await db
    .select({ logoUrl: stores.logoUrl })
    .from(stores)
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt)))
    .limit(1);
  return row?.logoUrl ?? null;
}

/** Runs a loader, turning a failure into `null` plus a `failed` entry (logged, never thrown). */
async function attempt<T, K extends string>(key: K, failed: K[], load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    console.error(`[editor-data] ${key} failed`, error instanceof Error ? error.message : error);
    failed.push(key);
    return null;
  }
}

/**
 * Brands, reviews and coupons for the canvas, all for the session seller
 * (reviews only for the products the store shows, with `catalog`; null is the account).
 */
export async function loadEditorStoreData(sellerId: string, catalog: StoreCatalogScope | null): Promise<EditorStoreData> {
  const failed: EditorStoreData["failed"] = [];
  const [brandRows, reviewRows, reviewStats, coupons] = await Promise.all([
    attempt("brands", failed, () => sellerBrandList(sellerId, catalog)),
    attempt("reviews", failed, () => storeReviews(sellerId, catalog, { limit: 24 })),
    attempt("reviews", failed, () => storeReviewStats(sellerId, catalog)),
    attempt("coupons", failed, () => sellerCoupons(sellerId, catalog?.storeId ?? null)),
  ]);
  return {
    brands: brandRows?.map(toEditorBrand) ?? null,
    reviews:
      reviewRows?.map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title,
        body: r.body,
        authorName: r.authorName,
        verified: r.verified,
        productId: r.productId,
        productTitle: { ar: r.productTitle.ar ?? r.productTitle.en ?? "", en: r.productTitle.en ?? r.productTitle.ar ?? "" },
        createdAt: r.createdAt,
      })) ?? null,
    reviewStats,
    coupons,
    failed: [...new Set(failed)],
  };
}

const toEditorCategory = (g: Awaited<ReturnType<typeof storeCategoryGroups>>[number]): EditorCategory => {
  const cover = typeof g.productImage === "string" ? g.productImage : (g.productImage as { url?: string } | null)?.url;
  return {
    id: g.key,
    name: { ar: g.nameAr || g.name || "", en: g.name || g.nameAr || "" },
    // The seller's own category photo first, else the best-rated product's.
    image: publicImage(g.ownImage, "categories") ?? publicImage(cover),
    productCount: g.productCount,
    // Main and sub-categories (F-95): category lists' "Show" option and pickers.
    parentId: g.parentKey,
    childCount: g.childKeys.length,
  };
};

/** The store's categories alone, as the editor lists them (Website › Header & footer). */
export async function loadEditorCategories(sellerId: string, catalog: StoreCatalogScope): Promise<EditorCategory[]> {
  return (await storeCategoryGroups(sellerId, catalog)).map(toEditorCategory);
}

const toEditorBrand = (b: Awaited<ReturnType<typeof sellerBrandList>>[number]): EditorBrand => ({ id: b.id, name: { ar: b.nameAr || b.name, en: b.name || b.nameAr || "" }, logo: publicImage(b.logoUrl) });

/** The store's brands alone (at most what a menu shows). */
export async function loadEditorBrands(sellerId: string, catalog: StoreCatalogScope): Promise<EditorBrand[]> {
  return (await sellerBrandList(sellerId, catalog, 100)).map(toEditorBrand);
}

/**
 * With `catalog`, only the products that store shows are listed (`productInStore`, scope
 * `shown`: its picks in selected catalog mode (D24), its own products after the split); null is the account.
 * With `salesStoreId`, units sold in that store's orders are loaded too (best sellers, trending).
 * With `productIds`, only those products (still only ones the store shows) and no categories (the code preview's picks).
 */
export async function loadEditorCatalog(
  sellerId: string,
  catalog: StoreCatalogScope | null,
  options: { salesStoreId?: string; productIds?: readonly string[] } = {},
): Promise<{ products: EditorProduct[]; categories: EditorCategory[]; salesFailed: boolean }> {
  const onlyIds = options.productIds;
  if (onlyIds && onlyIds.length === 0) return { products: [], categories: [], salesFailed: false };
  const salesFailed: "sales"[] = [];
  const salesStoreId = options.salesStoreId;
  const [sales90, sales14] = salesStoreId
    ? await Promise.all([
        attempt("sales", salesFailed, () => storeProductSales(sellerId, salesStoreId, BEST_SELLER_DAYS)),
        attempt("sales", salesFailed, () => storeProductSales(sellerId, salesStoreId, TRENDING_DAYS)),
      ])
    : [null, null];
  const rows = await db
    .select({
      id: products.id,
      images: products.images,
      price: products.price,
      isFeatured: products.isFeatured,
      isTrending: products.isTrending,
      isSeasonal: products.isSeasonal,
      categoryId: products.categoryId,
      quantity: products.quantity,
      trackStock: products.trackStock,
      createdAt: products.createdAt,
      averageRating: products.averageRating,
      titleAr: sql<string | null>`${sql`(SELECT t.title FROM ${productTranslations} t WHERE t.product_id = ${products.id} AND t.locale = 'ar' LIMIT 1)`}`,
      titleEn: sql<string | null>`${sql`(SELECT t.title FROM ${productTranslations} t WHERE t.product_id = ${products.id} AND t.locale = 'en' LIMIT 1)`}`,
      slug: sql<
        string | null
      >`${sql`(SELECT coalesce(t.slug, '') FROM ${productTranslations} t WHERE t.product_id = ${products.id} ORDER BY (t.locale = 'ar') DESC LIMIT 1)`}`,
    })
    .from(products)
    .where(
      and(
        eq(products.sellerId, sellerId),
        eq(products.status, "active"),
        catalog ? productShownInStore(catalog) : undefined,
        onlyIds ? inArray(products.id, [...onlyIds]) : undefined,
      ),
    )
    .orderBy(desc(products.createdAt))
    .limit(MAX_PRODUCTS);

  const list: EditorProduct[] = rows.map((row) => {
    const price = parsePriceJson(row.price);
    const final = price.final ?? null;
    const list = price.list ?? null;
    const title = { ar: row.titleAr ?? row.titleEn ?? "", en: row.titleEn ?? row.titleAr ?? "" };
    return {
      id: row.id,
      title,
      slug: row.slug || row.id,
      image: publicImage(Array.isArray(row.images) ? row.images[0] : null),
      price: final,
      compareAtPrice: list != null && final != null && list > final ? list : null,
      isFeatured: Boolean(row.isFeatured),
      categoryId: row.categoryId,
      inStock: row.trackStock === false || Number(row.quantity ?? 0) > 0,
      createdAt: row.createdAt ?? "",
      rating: row.averageRating != null && Number(row.averageRating) > 0 ? Number(row.averageRating) : null,
      sold90: sales90?.get(row.id) ?? 0,
      sold14: sales14?.get(row.id) ?? 0,
      trending: row.isTrending === true,
      seasonal: row.isSeasonal === true,
    };
  });

  if (onlyIds) return { salesFailed: salesFailed.length > 0, products: list, categories: [] };

  // The store's categories as the storefront shows them (seller categories, else Tallaby roots), in its order.
  const groups = await storeCategoryGroups(sellerId, catalog);
  // A main category's productIds hold its sub-categories' too (F-95); those come later in the list, so each product ends on its own category.
  const groupOf = new Map(groups.flatMap((g) => g.productIds.map((id) => [id, g.key] as const)));
  for (const product of list) {
    product.relatedCategoryId = product.categoryId;
    product.categoryId = groupOf.get(product.id) ?? product.categoryId;
  }

  return {
    salesFailed: salesFailed.length > 0,
    products: list,
    categories: groups.map(toEditorCategory),
  };
}
