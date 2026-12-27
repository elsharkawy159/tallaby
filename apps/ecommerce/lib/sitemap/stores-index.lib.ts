import { hostnameOf, storeRootDomain, storeUrl } from "@workspace/lib/storefront";
import { serializeSitemapIndex } from "./sitemap.lib";

/**
 * One sitemap for every store (ROADMAP.md F-185): `stores.mytallaby.com/sitemap.xml`
 * lists each store's own sitemap. It is submitted once in Search Console, under
 * the `mytallaby.com` domain property, which covers every store address; new
 * stores then join by themselves. "stores" is in RESERVED_SUBDOMAINS, so it is
 * never a store.
 */
const STORES_INDEX_SUBDOMAIN = "stores";

/** The route proxy.ts serves it from. */
export const STORES_INDEX_ROUTE = "/api/stores-sitemap";

export function isStoresIndexRequest(host: string | null | undefined, pathname: string): boolean {
  return pathname === "/sitemap.xml" && hostnameOf(host) === hostnameOf(`${STORES_INDEX_SUBDOMAIN}.${storeRootDomain()}`);
}

export type IndexedStore = { subdomain: string; lastModified: string | null };

export function serializeStoresIndex(stores: IndexedStore[]): string {
  return serializeSitemapIndex(
    stores.map(({ subdomain, lastModified }) => ({ url: `${storeUrl(subdomain)}/sitemap.xml`, lastModified })),
    { styled: false },
  );
}
