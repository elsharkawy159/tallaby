import { and, db, eq, inArray, isNull, sql } from "@workspace/db";
import { products, productTranslations, stores } from "@workspace/db/schema";
import { productInStoreOf } from "@workspace/lib/stores/scope/server";
import { isSwitchOnForRender } from "@workspace/lib/stores/switches/server";

/**
 * Whether `/products/{slug}` in `locale` opens a product of the store at
 * `subdomain`: the languages `getProductIdBySlug` looks in, and only a product
 * this store shows, as `getProductBySlug`. One light query for proxy.ts, which
 * can't use the page's cached read.
 */
export async function storeShowsProduct(subdomain: string, locale: string, slug: string): Promise<boolean> {
  const catalogSplit = await isSwitchOnForRender("stores_catalog_split");
  const [row] = await db
    .select({ id: products.id })
    .from(stores)
    .innerJoin(products, eq(products.sellerId, stores.sellerId))
    .innerJoin(productTranslations, eq(productTranslations.productId, products.id))
    .where(
      and(
        eq(stores.subdomain, subdomain),
        isNull(stores.deletedAt),
        eq(productTranslations.slug, slug),
        inArray(productTranslations.locale, [...new Set([locale, "ar", "en"])]),
        eq(products.status, "active"),
        productInStoreOf(sql`${stores.id}`, { catalogSplit }),
      ),
    )
    .limit(1);
  return Boolean(row);
}
