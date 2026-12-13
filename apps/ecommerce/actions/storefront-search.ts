"use server";

import { getProducts } from "@/lib/products/product-list.server";
import type { ProductCardProps } from "@/components/product";
import type { ProductLocale } from "@/lib/product-translations";
import { getRequestStoreSubdomain, getStorefrontBySubdomain } from "@/lib/storefront.server";
import { isStoreOfflineForRequest } from "@/lib/store-site/offline.server";
import { resolvePrice, resolvePrimaryImage } from "@/lib/utils";

export type StorefrontSearchResult = {
  id: string;
  title: string;
  slug: string;
  image: string;
  price: number;
};

const LIMIT = 6;

/** The language sent by the browser: Arabic or English as before, or one of this store's own languages (F-144a); anything else is Arabic. */
function searchLocale(locale: string, supported: readonly string[]): string {
  if (locale === "en") return "en";
  return locale !== "ar" && supported.includes(locale) ? locale : ("ar" satisfies ProductLocale);
}

/**
 * Live search of the header search box on a store website: the active
 * products this store shows only (`productInStore`, scope `shown`: its picks
 * in selected catalog mode (D24), its own products after the catalog split). The store comes
 * from the request host, never from the client (CLAUDE.md rule 5), so the
 * marketplace and an offline store get nothing.
 */
export async function searchStorefrontProducts(
  query: string,
  locale: string,
): Promise<{ results: StorefrontSearchResult[]; total: number }> {
  const search = typeof query === "string" ? query.trim().slice(0, 100) : "";
  if (search.length < 2) return { results: [], total: 0 };

  const subdomain = await getRequestStoreSubdomain();
  const store = subdomain ? await getStorefrontBySubdomain(subdomain) : null;
  if (!store || (await isStoreOfflineForRequest(store))) return { results: [], total: 0 };

  const language = searchLocale(locale, store.supportedLocales);
  const result = await getProducts({
    sellerId: store.id,
    storeId: store.storeId,
    searchQuery: search,
    sortBy: "popular",
    limit: LIMIT,
    locale: language,
    // Another store language (F-144a): its missing titles in the store's default language first.
    ...(language !== "ar" && language !== "en" && { defaultLocale: store.defaultLocale }),
  });
  if (!result.success) return { results: [], total: 0 };

  const results = (result.data ?? []).map((raw) => {
    const product = raw as unknown as ProductCardProps;
    return {
      id: String(product.id),
      title: String(product.title ?? ""),
      slug: String(product.slug ?? ""),
      image: resolvePrimaryImage(product.images),
      price: resolvePrice(product),
    };
  });
  return { results: results.filter((product) => product.slug), total: result.totalCount };
}
