"use server";

import { getLocale } from "next-intl/server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { and, count, db, desc, eq, exists, ilike, inArray, isNull, or, productTranslations, products, sql } from "@workspace/db";
import { taxonomyItemsInStore } from "@workspace/lib/stores/scope/server";
import type { TaxonomyResult } from "./categories-brands.dto";
import { TAXONOMY_PAGE_HREF, escapeLike } from "./categories-brands.lib";
import { CATEGORY_PRODUCTS_PAGE_SIZE, listCategoryProductsSchema, moveProductsSchema, type CategoryProductsPage } from "./category-tree.dto";
import { TaxonomyError, invalidateTaxonomy, requireTaxonomyStore, taxonomyFailure } from "./taxonomy-shared.server";

/**
 * Products › Categories: the products with no category (or a category's own),
 * and moving the picked ones together (ROADMAP.md F-125). Products are read and
 * written only through the checked store (`inStore`), and the target category
 * must be in the same store's list.
 *
 * "No category" is `seller_category_id IS NULL`. On the storefront such a
 * product still shows in the store category that was picked from its Tallaby
 * category (`storeCategoryGroups`); that rule doesn't change here.
 */

/** One page of products, newest first, searched by name or SKU. */
export async function listCategoryProducts(storeId: string, input: unknown): Promise<TaxonomyResult<CategoryProductsPage>> {
  try {
    const ctx = await requireTaxonomyStore(storeId, "products.lookup");
    const parsed = listCategoryProductsSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "invalidInput" };
    const { categoryId, query, page } = parsed.data;
    if (!(await taxonomyItemsInStore(ctx.scope, { sellerCategoryId: categoryId }))) return { success: false, error: "notFound" };

    const pattern = `%${escapeLike(query)}%`;
    const where = and(
      eq(products.sellerId, ctx.scope.sellerId),
      ctx.inStore,
      isNull(products.deletedAt),
      isNull(products.purgedAt),
      categoryId === null ? isNull(products.sellerCategoryId) : eq(products.sellerCategoryId, categoryId),
      query
        ? or(
            ilike(products.sku, pattern),
            exists(
              db
                .select({ one: sql`1` })
                .from(productTranslations)
                .where(and(eq(productTranslations.productId, products.id), ilike(productTranslations.title, pattern))),
            ),
          )
        : undefined,
    );
    const locale = await getLocale();
    const [[counted], rows] = await Promise.all([
      db.select({ total: count() }).from(products).where(where),
      db
        .select({
          id: products.id,
          status: products.status,
          image: sql<string | null>`${products.images}->>0`,
          // Nested sql keeps the table name on outer columns; a no-join select strips it from a bare field (outer-column.test.ts).
          title: sql<
            string | null
          >`${sql`(SELECT t.title FROM ${productTranslations} t WHERE t.product_id = ${products.id} ORDER BY (t.locale = ${locale}) DESC LIMIT 1)`}`,
        })
        .from(products)
        .where(where)
        .orderBy(sql`${products.createdAt} DESC NULLS LAST`, desc(products.id))
        .limit(CATEGORY_PRODUCTS_PAGE_SIZE)
        .offset((page - 1) * CATEGORY_PRODUCTS_PAGE_SIZE),
    ]);
    return {
      success: true,
      data: {
        products: rows.map((r) => ({ id: r.id, title: r.title ?? "", image: r.image || null, status: r.status ?? "draft" })),
        total: counted?.total ?? 0,
        page,
      },
    };
  } catch (error) {
    return taxonomyFailure(error, "list products");
  }
}

/** Gives the picked products one category, or none. All of them or, when one isn't in this store (or is in Trash), none. */
export async function moveProductsToCategory(storeId: string, input: unknown): Promise<TaxonomyResult<{ moved: number }>> {
  try {
    const ctx = await requireTaxonomyStore(storeId, "products.edit");
    const parsed = moveProductsSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "invalidInput" };
    const ids = [...new Set(parsed.data.productIds)];
    const { categoryId } = parsed.data;

    await db.transaction(async (tx) => {
      if (!(await taxonomyItemsInStore(ctx.scope, { sellerCategoryId: categoryId }, tx))) throw new TaxonomyError("notFound");
      const updated = await tx
        .update(products)
        .set({ sellerCategoryId: categoryId })
        .where(
          and(
            inArray(products.id, ids),
            eq(products.sellerId, ctx.scope.sellerId),
            ctx.inStore,
            isNull(products.deletedAt),
            isNull(products.purgedAt),
          ),
        )
        .returning({ id: products.id });
      if (updated.length !== ids.length) throw new TaxonomyError("notFound");
    });

    revalidateDashboardPath(TAXONOMY_PAGE_HREF.category, "page");
    await invalidateTaxonomy(ctx);
    return { success: true, data: { moved: ids.length } };
  } catch (error) {
    return taxonomyFailure(error, "move products");
  }
}
