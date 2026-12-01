import { isSwitchOn } from "@/lib/platform-switches.server";
import { getProductIdBySlug, getProductSlugForLocaleStrict } from "@/lib/product-translations";
import { getStorefrontBySubdomain } from "@/lib/storefront.server";
import { souqProductCanonical, souqStoreProductPaths } from "./souq-canonical.lib";
import type { SouqLocale } from "./souq-links.lib";

/**
 * The store's own canonical URL of a listed product (F-118g B4), from the same
 * reads as the store product page's metadata: the storefront record
 * (`getStorefrontBySubdomain`, the cached read `resolveStorefront` uses: its
 * custom domain, languages and default language) and each language's strict
 * slug checked against the store's slug lookup. Null when the store record is
 * gone or is another seller's or store's: then the page sends no canonical
 * rather than a wrong one (audit (c)). The Souq product page is ISR (300 s),
 * so this runs once per page per revalidation.
 */
export async function souqStoreProductCanonical(input: {
  subdomain: string;
  sellerId: string;
  storeId: string;
  productId: string;
  slug: string;
  locale: SouqLocale;
}): Promise<string | null> {
  const store = await getStorefrontBySubdomain(input.subdomain);
  if (!store || store.id !== input.sellerId || store.storeId !== input.storeId) return null;
  const scope = { sellerId: store.id, storeId: store.storeId, catalogSplit: await isSwitchOn("stores_catalog_split") };
  const entries = await Promise.all(
    (["ar", "en"] as const).map(async (l) => {
      const own = await getProductSlugForLocaleStrict(input.productId, l);
      const opensThisProduct = own ? (await getProductIdBySlug(own, l, scope)) === input.productId : false;
      return [l, { slug: own, opensThisProduct }] as const;
    }),
  );
  const paths = souqStoreProductPaths(Object.fromEntries(entries), input.slug, input.locale);
  return souqProductCanonical(store, input.locale, paths);
}
