/**
 * One page of the storefront catalog (/products, and the classic home):
 * the products, their count and the query the page's links carry (F-154c).
 * Unfiltered pages keep their cached reads and never touch the product index.
 */
import type { StoreCategoryFilter } from "@workspace/lib/store-sites/catalog-data";
import type { StoreQuery } from "@/components/store-page/store-products";
import { getProducts } from "@/lib/products/product-list.server";
import { storefrontSortBy } from "./featured-sort.lib";
import { shopFilterCount } from "./shop-filters.lib";
import { loadShopListing, type ShopListing } from "./shop-index.server";

export type CatalogPageInput = {
  sellerId: string;
  /** The request host's store, never a client value. */
  storeId: string;
  locale: string;
  /** The store's default language, read by a store language other than Arabic and English (F-144a). */
  storeDefault?: string;
  storeCategory?: StoreCategoryFilter;
  /** `query.brand` is a brand of this store, already checked by the caller. */
  query: StoreQuery;
  pageSize: number;
  /** The query's listing when the page loads it for its filters; awaited only when a filter is on. */
  listing?: Promise<ShopListing>;
};

export type CatalogPage = {
  products: unknown[];
  /** The number of products listed, from the list's own read: the index can be some minutes old. */
  total: number;
  /** The query with only the filters that were applied. */
  query: StoreQuery;
};

export async function readCatalogPage({ sellerId, storeId, locale, storeDefault, storeCategory, query, pageSize, listing }: CatalogPageInput): Promise<CatalogPage> {
  const offset = (query.page - 1) * pageSize;
  const base = {
    sellerId,
    storeId,
    storeCategory,
    // A seller category opens on its manual order (F-24d, 0128).
    sortBy: storefrontSortBy(query.sort, storeCategory?.sellerCategoryId),
    limit: pageSize,
    locale,
    // Only another store language reads it (F-144a): Arabic and English keep their cache keys.
    ...(locale !== "ar" && locale !== "en" && storeDefault && { defaultLocale: storeDefault }),
  };

  if (query.filters) {
    const { ids, applied } = await (listing ?? loadShopListing({
      sellerId,
      storeId,
      locale,
      category: storeCategory,
      brandId: query.brand,
      search: query.search,
      filters: query.filters,
    }));
    query = { ...query, filters: shopFilterCount(applied) ? applied : undefined };
    if (ids) {
      // The ids already carry the brand and the search. A page past the last one lists nothing.
      if (offset >= ids.length) return { products: [], total: 0, query };
      const result = await getProducts({ ...base, productIds: ids, offset, uncached: true });
      return { products: result.data, total: result.totalCount, query };
    }
  }

  const filters = { ...base, sellerBrandId: query.brand, searchQuery: query.search };
  // A page past the last one lists nothing (the "no matches" state), and is
  // never read on its own: any ?page= would otherwise be a new cache entry. The first
  // page's cached read gives the count; a search isn't cached, so it skips this.
  if (query.page > 1 && !query.search) {
    const first = await getProducts({ ...filters, offset: 0 });
    if (query.page > Math.ceil(first.totalCount / pageSize)) return { products: [], total: 0, query };
  }
  const result = await getProducts({ ...filters, offset });
  return { products: result.data, total: result.totalCount, query };
}
