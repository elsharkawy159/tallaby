import { and, asc, count, db, eq, isNull, products, sellerProductBrands, sellerProductCategories, sql } from "@workspace/db";
import { categoryPaths, flattenCategoryTree } from "@workspace/lib/store-sites/category-tree";
import { taxonomyInStore, type TaxonomyScope } from "@workspace/lib/stores/scope/server";
import type { SellerTaxonomyItem, SellerTaxonomyOption, TaxonomyKind } from "./categories-brands.dto";
import { rollUpProductCounts } from "./category-tree-view.lib";
import type { TaxonomyContext } from "./taxonomy-shared.server";

/**
 * One store's list (categories or brands), in its order, with how many
 * products use each item. The scope comes from `requireProductStore` (the
 * session's seller and a store they own, checked): before the catalog split
 * it is the seller's one list (every store shows the same), after it the
 * store's own (`taxonomyInStore`, F-87d). Never cached (seller data).
 *
 * Categories come in tree order (0171, 0201): each category, then everything
 * inside it; `productCount` adds the products of everything inside
 * (`ownProductCount` is its own). With no sub-categories this is exactly the
 * position order, as before.
 */
export async function loadSellerTaxonomyList(scope: TaxonomyScope, kind: TaxonomyKind): Promise<SellerTaxonomyItem[]> {
  const { sellerId } = scope;
  if (kind === "category") {
    const rows = await db
      .select({
        id: sellerProductCategories.id,
        parentId: sellerProductCategories.parentId,
        position: sellerProductCategories.position,
        name: sellerProductCategories.name,
        nameAr: sellerProductCategories.nameAr,
        sourceId: sellerProductCategories.sourceCategoryId,
        image: sellerProductCategories.imageUrl,
        pageText: sellerProductCategories.pageText,
        // Nested sql keeps the table name on outer columns; a no-join select strips it from a bare field (outer-column.test.ts).
        // After the split a product may only use its own store's category (0163 trigger), so the seller filter is enough.
        ownProductCount: sql<number>`${sql`(SELECT count(*)::int FROM ${products} p WHERE p.seller_category_id = ${sellerProductCategories.id} AND p.seller_id = ${sellerId} AND p.deleted_at IS NULL)`}`,
      })
      .from(sellerProductCategories)
      .where(taxonomyInStore(sellerProductCategories, scope))
      .orderBy(asc(sellerProductCategories.position), asc(sellerProductCategories.createdAt));
    return rollUpProductCounts(flattenCategoryTree(rows).map(({ position: _position, ...r }) => r));
  }
  const brandRows = await db
    .select({
      id: sellerProductBrands.id,
      name: sellerProductBrands.name,
      nameAr: sellerProductBrands.nameAr,
      sourceId: sellerProductBrands.sourceBrandId,
      image: sellerProductBrands.logoUrl,
      // Nested sql keeps the table name on outer columns; a no-join select strips it from a bare field (outer-column.test.ts).
      productCount: sql<number>`${sql`(SELECT count(*)::int FROM ${products} p WHERE p.seller_brand_id = ${sellerProductBrands.id} AND p.seller_id = ${sellerId} AND p.deleted_at IS NULL)`}`,
    })
    .from(sellerProductBrands)
    .where(taxonomyInStore(sellerProductBrands, scope))
    .orderBy(asc(sellerProductBrands.position), asc(sellerProductBrands.createdAt));
  return brandRows.map((r) => ({ ...r, parentId: null, ownProductCount: r.productCount }));
}

/** The store's products with no category (not in Trash), for the card at the top of the Categories page. */
export async function countProductsWithoutCategory({ scope, inStore }: Pick<TaxonomyContext, "scope" | "inStore">): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(products)
    .where(and(eq(products.sellerId, scope.sellerId), inStore, isNull(products.sellerCategoryId), isNull(products.deletedAt), isNull(products.purgedAt)));
  return row?.total ?? 0;
}

/**
 * The store's category and brand lists, slim, for the product form's pickers
 * and AI autofill matching. Categories in tree order, each with the names of
 * the categories it sits in (`path`, for "Main › Sub › Sub"); brands in their
 * list order.
 * `brands: false` skips the brand query (the AI autofill prompt only names
 * categories) and returns an empty brand list.
 */
export async function loadSellerTaxonomyOptions(
  scope: TaxonomyScope,
  options: { brands?: boolean } = {},
): Promise<{ categories: SellerTaxonomyOption[]; brands: SellerTaxonomyOption[] }> {
  const [rows, brands] = await Promise.all([
    db
      .select({
        id: sellerProductCategories.id,
        name: sellerProductCategories.name,
        nameAr: sellerProductCategories.nameAr,
        sourceId: sellerProductCategories.sourceCategoryId,
        parentId: sellerProductCategories.parentId,
        position: sellerProductCategories.position,
      })
      .from(sellerProductCategories)
      .where(taxonomyInStore(sellerProductCategories, scope))
      .orderBy(asc(sellerProductCategories.position), asc(sellerProductCategories.createdAt)),
    options.brands === false
      ? Promise.resolve([] as SellerTaxonomyOption[])
      : db
          .select({ id: sellerProductBrands.id, name: sellerProductBrands.name, nameAr: sellerProductBrands.nameAr })
          .from(sellerProductBrands)
          .where(taxonomyInStore(sellerProductBrands, scope))
          .orderBy(asc(sellerProductBrands.position), asc(sellerProductBrands.createdAt)),
  ]);
  const paths = categoryPaths(rows);
  const categories = flattenCategoryTree(rows).map(({ position: _position, ...r }) => {
    const path = paths.get(r.id)!.slice(0, -1).map(({ name, nameAr }) => ({ name, nameAr }));
    const parent = path.at(-1);
    return { ...r, parentName: parent?.name ?? null, parentNameAr: parent?.nameAr ?? null, path };
  });
  return { categories, brands };
}
