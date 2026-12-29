import { invalidateWholeStore, type CacheInvalidation } from "@workspace/cache/invalidate";
import { and, db, eq, products, sellerCustomDomains } from "@workspace/db";

/** Plenty for any real store; a bigger catalog still gets its store-wide tags. */
const MAX_PRODUCT_TAGS = 5000;

/**
 * Every storefront cache of one store: design, pages, products, categories,
 * profile and domains. For Admin's "Refresh cache", and the seller's "Clear
 * store cache" and "Delete store". Pass a store already checked against the
 * session (or read by an admin), never a client value.
 */
export async function wholeStoreInvalidation(store: { id: string; sellerId: string; subdomain: string }): Promise<CacheInvalidation> {
  const [domains, items] = await Promise.all([
    db
      .select({ domain: sellerCustomDomains.domain })
      .from(sellerCustomDomains)
      .where(and(eq(sellerCustomDomains.storeId, store.id), eq(sellerCustomDomains.sellerId, store.sellerId))),
    db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.storeId, store.id), eq(products.sellerId, store.sellerId)))
      .limit(MAX_PRODUCT_TAGS),
  ]);
  return invalidateWholeStore({
    sellerId: store.sellerId,
    storeId: store.id,
    subdomain: store.subdomain,
    domains: domains.map((d) => d.domain),
    productIds: items.map((p) => p.id),
  });
}
