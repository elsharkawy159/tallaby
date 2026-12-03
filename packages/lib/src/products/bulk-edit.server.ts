import type { ProductCacheSnapshot } from "@workspace/cache/invalidate";
import { and, asc, db, eq, inArray, isNull, productTranslations, productVariants, products } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import type { ProductStatusValue as ProductStatus } from "./agent-products.lib";
import { canonicalTime, type BulkProductRow, type ProductValues } from "./bulk-edit.lib";

/**
 * The rows a bulk product edit works on (ROADMAP.md F-24a), shared by the
 * dashboard's bulk edit and the API's price changes (F-17b). Always scoped by
 * the seller and `inStore` (productInStore of a checked store); skips Trash.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

export type LoadedBulkRow = BulkProductRow & {
  title: string;
  sellerId: string;
  /** `products.store_id`: the store whose catalog cache a change purges (F-87c). */
  storeId: string | null;
  categoryId: string;
  brandId: string | null;
  isFeatured: boolean | null;
  isTrending: boolean | null;
  isSeasonal: boolean | null;
  isMostSelling: boolean | null;
  isPlatformChoice: boolean | null;
  sponsored: boolean | null;
  slugs: { locale: string; slug: string | null }[];
};

/** Three queries whatever the number of products, in the order of `ids`; `lock` holds the product rows. */
export async function loadBulkRows(
  q: Queryable,
  sellerId: string,
  inStore: SQL,
  ids: string[],
  lock: boolean,
  locale: string,
): Promise<LoadedBulkRow[]> {
  if (!ids.length) return [];
  const base = q
    .select({
      id: products.id,
      sellerId: products.sellerId,
      storeId: products.storeId,
      categoryId: products.categoryId,
      brandId: products.brandId,
      status: products.status,
      images: products.images,
      quantity: products.quantity,
      trackStock: products.trackStock,
      price: products.price,
      isFeatured: products.isFeatured,
      isTrending: products.isTrending,
      isSeasonal: products.isSeasonal,
      isMostSelling: products.isMostSelling,
      isPlatformChoice: products.isPlatformChoice,
      sponsored: products.sponsored,
    })
    .from(products)
    .where(and(eq(products.sellerId, sellerId), inArray(products.id, ids), isNull(products.deletedAt), inStore));
  // Products, then variants, each by id: the order checkout locks them in. NO KEY, because the stock history a
  // checkout writes points at the product and must not wait for this.
  const rows = lock ? await base.orderBy(asc(products.id)).for("no key update") : await base;
  if (!rows.length) return [];
  const found = rows.map((r) => r.id);

  // Sequential: inside a transaction both queries share one connection.
  const variantRows = q
      .select({
        id: productVariants.id,
        productId: productVariants.productId,
        title: productVariants.title,
        price: productVariants.price,
        stock: productVariants.stock,
        discountEndsAt: productVariants.discountEndsAt,
        position: productVariants.position,
      })
      .from(productVariants)
      .where(inArray(productVariants.productId, found))
      .orderBy(asc(productVariants.id));
  const variants = lock ? await variantRows.for("no key update") : await variantRows;
  const translations = await q
      .select({
        productId: productTranslations.productId,
        locale: productTranslations.locale,
        slug: productTranslations.slug,
        title: productTranslations.title,
      })
      .from(productTranslations)
      .where(inArray(productTranslations.productId, found));

  const order = new Map(ids.map((id, i) => [id, i]));
  return rows
    .map((row) => {
      const own = translations.filter((t) => t.productId === row.id);
      const title =
        own.find((t) => t.locale === locale)?.title || own.find((t) => t.title)?.title || "";
      return {
        ...row,
        status: row.status as ProductStatus,
        quantity: Math.max(0, Math.trunc(Number(row.quantity) || 0)),
        title,
        slugs: own.map((t) => ({ locale: t.locale, slug: t.slug })),
        variants: variants
          .filter((v) => v.productId === row.id)
          .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
          .map((v) => ({
            id: v.id,
            title: v.title,
            price: v.price,
            stock: v.stock ?? 0,
            discountEndsAt: canonicalTime(v.discountEndsAt),
          })),
      };
    })
    .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

/** What the cache purge of a changed product needs. */
export function bulkRowSnapshot(row: LoadedBulkRow, values: ProductValues = {}): ProductCacheSnapshot {
  return {
    id: row.id,
    sellerId: row.sellerId,
    storeId: row.storeId,
    categoryId: row.categoryId,
    brandId: row.brandId,
    slugs: row.slugs,
    status: values.status ?? row.status,
    isFeatured: row.isFeatured ?? false,
    isTrending: row.isTrending ?? false,
    isSeasonal: row.isSeasonal ?? false,
    isMostSelling: row.isMostSelling ?? false,
    isPlatformChoice: row.isPlatformChoice ?? false,
    sponsored: row.sponsored ?? false,
    priceKey: JSON.stringify(("price" in values ? values.price : row.price) ?? null),
  };
}
