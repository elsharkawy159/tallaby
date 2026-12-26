"use server";

import { unstable_rethrow } from "next/navigation";
import { db } from "@workspace/db";
import {
  brands,
  categories,
  products,
  sellers,
} from "@workspace/db";
import { searchSellersForAdmin } from "@workspace/lib/admin/server";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lt,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { getAdminUser } from "./auth";
import { addedViaCondition, productAddedVia } from "@/lib/products/added-via.query";
import { loadStoreOrigins } from "@/lib/products/store-origins.server";
import {
  LOW_STOCK_THRESHOLD,
  PRODUCT_STATUSES,
  storefrontProductUrl,
} from "@/app/(dashboard)/products/products.lib";

type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export type ProductStockLevel = "in-stock" | "low-stock" | "out-of-stock";
export type ProductFlag =
  | "featured"
  | "trending"
  | "seasonal"
  | "sponsored"
  | "platform-choice"
  | "most-selling"
  | "free-delivery";
export type AdminProductsSortId =
  | "createdAt"
  | "updatedAt"
  | "title"
  | "price"
  | "quantity"
  | "averageRating";

export interface AdminProductsQuery {
  limit?: number;
  offset?: number;
  search?: string;
  status?: string[];
  categoryId?: string[];
  brandId?: string[];
  /** Seller ids or slugs (the `?seller=` link from the sellers page uses slugs). */
  seller?: string[];
  stock?: string[];
  flags?: string[];
  /** How it was added (0199): a method, or "unknown" for older products. */
  via?: string[];
  /** AI marker (0112), from the links on the AI usage and seller pages: "ai" (any), "autofill_add", "autofill_edit" or "not-ai". */
  ai?: string[];
  createdFrom?: string;
  createdTo?: string;
  sort?: { id: AdminProductsSortId; desc: boolean } | null;
  /** Put pending (awaiting review) products ahead of the `sort` order. */
  pendingFirst?: boolean;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FLAG_COLUMNS: Record<ProductFlag, SQL> = {
  featured: sql`${products.isFeatured} = true`,
  trending: sql`${products.isTrending} = true`,
  seasonal: sql`${products.isSeasonal} = true`,
  sponsored: sql`${products.sponsored} = true`,
  "platform-choice": sql`${products.isPlatformChoice} = true`,
  "most-selling": sql`${products.isMostSelling} = true`,
  "free-delivery": sql`${products.freeDelivery} = true`,
};

const finalPrice = sql`coalesce((${products.price}->>'final')::numeric, 0)`;
// Subqueries spell out other tables' columns literally: the relational
// `findMany` rewrites every drizzle column in raw `where`/`orderBy` SQL to the
// root `products` alias, so `${productTranslations.title}` would render as
// `"products"."title"` and fail. Only `${products.*}` columns are safe here.
/** The stock the list shows: the sum of the variants when there are any, else the product's own. */
const stockNumber = sql<string>`coalesce(
  (select sum(coalesce(pv.stock, 0)) from product_variants pv where pv.product_id = ${products.id}),
  ${products.quantity}, 0
)::numeric`;
/** Sorting puts products whose stock isn't counted last, whatever is stored on them. */
const sortedStock = sql`case when ${products.trackStock} then ${stockNumber} end`;
const enTitle = sql<string>`(
  select pt.title from product_translations pt
  where pt.product_id = ${products.id}
  order by (pt.locale = 'en') desc
  limit 1
)`;

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

async function resolveSellerIds(values: string[]): Promise<string[]> {
  const ids = values.filter((value) => UUID_RE.test(value));
  const slugs = values.filter((value) => !UUID_RE.test(value));
  if (!slugs.length) return ids;
  const rows = await db
    .select({ id: sellers.id })
    .from(sellers)
    .where(inArray(sellers.slug, slugs));
  return [...ids, ...rows.map((row) => row.id)];
}

async function buildWhere(query: AdminProductsQuery): Promise<SQL | undefined> {
  const conditions: SQL[] = [];

  const statuses = (query.status ?? []).filter((value): value is ProductStatus =>
    (PRODUCT_STATUSES as readonly string[]).includes(value)
  );
  if (statuses.length) conditions.push(inArray(products.status, statuses));

  const categoryIds = (query.categoryId ?? []).filter((id) => UUID_RE.test(id));
  if (categoryIds.length) {
    conditions.push(inArray(products.categoryId, categoryIds));
  }

  const brandIds = (query.brandId ?? []).filter((id) => UUID_RE.test(id));
  if (brandIds.length) conditions.push(inArray(products.brandId, brandIds));

  if (query.seller?.length) {
    const sellerIds = await resolveSellerIds(query.seller);
    // Unknown slug -> empty result rather than an unfiltered list.
    conditions.push(
      sellerIds.length ? inArray(products.sellerId, sellerIds) : sql`false`
    );
  }

  const stockConditions = (query.stock ?? []).flatMap((level): SQL[] => {
    switch (level as ProductStockLevel) {
      case "out-of-stock":
        return [sql`${products.trackStock} and ${stockNumber} <= 0`];
      case "low-stock":
        return [
          sql`${products.trackStock} and ${stockNumber} > 0 and ${stockNumber} < ${LOW_STOCK_THRESHOLD}`,
        ];
      case "in-stock":
        return [sql`(${products.trackStock} = false or ${stockNumber} >= ${LOW_STOCK_THRESHOLD})`];
      default:
        return [];
    }
  });
  if (stockConditions.length) conditions.push(or(...stockConditions)!);

  const flagConditions = (query.flags ?? [])
    .map((flag) => FLAG_COLUMNS[flag as ProductFlag])
    .filter(Boolean);
  if (flagConditions.length) conditions.push(or(...flagConditions)!);

  const viaCondition = addedViaCondition(query.via ?? []);
  if (viaCondition) conditions.push(viaCondition);

  const aiConditions = (query.ai ?? []).flatMap((value): SQL[] => {
    switch (value) {
      case "ai":
        return [sql`${products.aiSource} is not null`];
      case "autofill_add":
      case "autofill_edit":
        return [eq(products.aiSource, value)];
      case "not-ai":
        return [sql`${products.aiSource} is null`];
      default:
        return [];
    }
  });
  if (aiConditions.length) conditions.push(or(...aiConditions)!);

  if (query.createdFrom) {
    conditions.push(gte(products.createdAt, query.createdFrom));
  }
  if (query.createdTo) conditions.push(lt(products.createdAt, query.createdTo));

  const search = query.search?.trim();
  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    const searchConditions: SQL[] = [
      ilike(products.sku, pattern),
      // Title or slug in any locale, so Arabic titles are searchable too.
      sql`exists (
        select 1 from product_translations pt
        where pt.product_id = ${products.id}
          and (pt.title ilike ${pattern} or pt.slug ilike ${pattern})
      )`,
      sql`exists (
        select 1 from product_variants pv
        where pv.product_id = ${products.id}
          and (pv.sku ilike ${pattern} or pv.bar_code ilike ${pattern})
      )`,
      sql`exists (
        select 1 from brands b
        where b.id = ${products.brandId} and b.name ilike ${pattern}
      )`,
      sql`exists (
        select 1 from categories c
        where c.id = ${products.categoryId}
          and (c.name ilike ${pattern} or c.name_ar ilike ${pattern})
      )`,
      sql`exists (
        select 1 from sellers s
        where s.id = ${products.sellerId}
          and (s.business_name ilike ${pattern} or s.display_name ilike ${pattern})
      )`,
    ];
    if (UUID_RE.test(search)) searchConditions.push(eq(products.id, search));
    conditions.push(or(...searchConditions)!);
  }

  return conditions.length ? and(...conditions) : undefined;
}

/** Server-side filtered, sorted and paginated admin products list. */
export async function getAdminProducts(query: AdminProductsQuery = {}) {
  try {
    await getAdminUser();

    const limit = Math.min(query.limit || 20, 100);
    const offset = query.offset || 0;
    const where = await buildWhere(query);

    const sortExpression = {
      createdAt: products.createdAt,
      updatedAt: products.updatedAt,
      title: enTitle,
      price: finalPrice,
      quantity: sortedStock,
      averageRating: products.averageRating,
    }[query.sort?.id ?? "createdAt"];
    const direction = query.sort?.desc === false ? asc : desc;

    // Sequential (not Promise.all) to stay within the serverless pool.
    const rows = await db.query.products.findMany({
      where,
      columns: {
        id: true,
        sku: true,
        status: true,
        averageRating: true,
        reviewCount: true,
        storeId: true,
        trackStock: true,
        price: true,
        images: true,
        isFeatured: true,
        isTrending: true,
        isSeasonal: true,
        sponsored: true,
        isPlatformChoice: true,
        isMostSelling: true,
        freeDelivery: true,
        createdAt: true,
        updatedAt: true,
      },
      extras: {
        addedVia: productAddedVia.as("added_via_shown"),
        stock: stockNumber.as("stock_shown"),
      },
      with: {
        brand: { columns: { id: true, name: true } },
        category: { columns: { id: true, name: true } },
        seller: {
          columns: {
            id: true,
            slug: true,
            businessName: true,
            displayName: true,
          },
        },
        productTranslations: {
          columns: { locale: true, title: true, slug: true },
        },
      },
      orderBy: [
        ...(query.pendingFirst
          ? [sql`(${products.status} = 'pending') desc`]
          : []),
        sql`${direction(sortExpression)} nulls last`,
        desc(products.id),
      ],
      limit,
      offset,
    });

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(where);

    // A link that can't be worked out must not take the list down with it.
    const origins = await loadStoreOrigins(rows.map((row) => row.storeId)).catch((error) => {
      console.error("Error fetching the stores' addresses:", error);
      return new Map<string, string>();
    });

    const data = rows.map(({ productTranslations: translations, images: rawImages, storeId, stock, ...product }) => {
      const translation =
        translations.find((t) => t.locale === "en") ?? translations[0];
      const images = Array.isArray(rawImages)
        ? (rawImages as unknown[]).filter(
            (image): image is string => typeof image === "string"
          )
        : [];
      return {
        ...product,
        image: images[0] ?? null,
        title: translation?.title ?? "Untitled product",
        storefrontUrl: storefrontProductUrl(storeId ? origins.get(storeId) : null, translation?.slug),
        stock: Number(stock ?? 0),
      };
    });

    return {
      success: true as const,
      data,
      totalCount: Number(countRow?.count ?? 0),
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching admin products:", error);
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/** How many products have each status, in every store and whatever the filters. */
export async function getProductStatusCounts() {
  try {
    await getAdminUser();
    const rows = await db
      .select({ status: products.status, count: sql<number>`count(*)::int` })
      .from(products)
      .groupBy(products.status);
    const counts: Record<ProductStatus, number> = { draft: 0, pending: 0, active: 0, rejected: 0 };
    for (const row of rows) counts[row.status] = Number(row.count);
    return { success: true as const, data: counts };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error counting products:", error);
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/** Options for the category and brand filters (all of them, not just the current page). */
export async function getProductFilterOptions() {
  try {
    await getAdminUser();

    const categoryRows = await db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .orderBy(asc(categories.name));
    const brandRows = await db
      .select({ id: brands.id, name: brands.name })
      .from(brands)
      .orderBy(asc(brands.name));

    return {
      success: true as const,
      data: {
        categories: categoryRows
          .filter((row) => row.name)
          .map((row) => ({ value: row.id, label: row.name as string })),
        brands: brandRows.map((row) => ({ value: row.id, label: row.name })),
      },
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching product filter options:", error);
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/** The names behind `?seller=`, keyed by what the URL holds: an id or a slug. Unknown ones are left out. */
export async function getProductSellerLabels(values: string[]) {
  try {
    await getAdminUser();
    const wanted = [...new Set(values)].slice(0, 50);
    if (!wanted.length) return { success: true as const, data: [] };
    const ids = wanted.filter((value) => UUID_RE.test(value)).map((value) => value.toLowerCase());
    const rows = await db
      .select({
        id: sellers.id,
        slug: sellers.slug,
        name: sql<string>`coalesce(nullif(${sellers.businessName}, ''), ${sellers.displayName})`,
      })
      .from(sellers)
      .where(or(ids.length ? inArray(sellers.id, ids) : undefined, inArray(sellers.slug, wanted)));
    return {
      success: true as const,
      data: wanted.flatMap((value) => {
        const row = rows.find(({ id, slug }) => id === value.toLowerCase() || slug === value);
        return row ? [{ value, label: row.name }] : [];
      }),
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching seller names:", error);
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/** The Seller filter's search: at most 8, by name, owner, phone, store or domain. */
export async function searchProductSellers(term: string) {
  try {
    await getAdminUser();
    const rows = await searchSellersForAdmin(term);
    return {
      success: true as const,
      data: rows.map((row) => {
        const storeNames = row.stores.map((store) => store.name);
        const label = row.businessName || row.ownerName || storeNames[0] || "Unnamed seller";
        const otherNames = [...new Set(storeNames)].filter((name) => name !== label);
        return {
          value: row.id,
          label,
          hint: [...otherNames, row.ownerEmail].filter(Boolean).join(" · ") || undefined,
        };
      }),
    };
  } catch (error) {
    console.error("Error searching sellers:", error);
    return { success: false as const, error: "Couldn't search sellers. Try again." };
  }
}

export interface ProductFormCategoryOption {
  id: string;
  name: string;
  nameAr: string | null;
  /** Ancestors' names, root first (excludes the category itself). */
  ancestors: string[];
  isLeaf: boolean;
}

export interface ProductFormBrandOption {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
}

/** Category tree (with breadcrumb paths) and brands for the product edit pickers. */
export async function getProductFormOptions() {
  try {
    await getAdminUser();

    const categoryRows = await db
      .select({
        id: categories.id,
        name: categories.name,
        nameAr: categories.nameAr,
        parentId: categories.parentId,
      })
      .from(categories);
    const brandRows = await db
      .select({
        id: brands.id,
        name: brands.name,
        slug: brands.slug,
        logoUrl: brands.logoUrl,
      })
      .from(brands)
      .orderBy(asc(brands.name));

    const byId = new Map(categoryRows.map((row) => [row.id, row]));
    const parentIds = new Set(categoryRows.map((row) => row.parentId));

    const ancestorsOf = (id: string): string[] => {
      const path: string[] = [];
      const seen = new Set<string>([id]);
      let parentId = byId.get(id)?.parentId;
      while (parentId && !seen.has(parentId)) {
        seen.add(parentId);
        const parent = byId.get(parentId);
        if (!parent) break;
        path.unshift(parent.name ?? "Unnamed");
        parentId = parent.parentId;
      }
      return path;
    };

    const categoryOptions: ProductFormCategoryOption[] = categoryRows
      .map((row) => ({
        id: row.id,
        name: row.name ?? "Unnamed",
        nameAr: row.nameAr,
        ancestors: ancestorsOf(row.id),
        isLeaf: !parentIds.has(row.id),
      }))
      .sort((a, b) =>
        [...a.ancestors, a.name]
          .join(" / ")
          .localeCompare([...b.ancestors, b.name].join(" / "))
      );

    return {
      success: true as const,
      data: { categories: categoryOptions, brands: brandRows },
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching product form options:", error);
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
