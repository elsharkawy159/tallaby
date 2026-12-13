import { cache } from "react";
import { storeHostname, storeUrl } from "@workspace/lib/storefront";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "./current-store.server";

/** `href` opens the store through /api/stores/<id>/view (a redirect to its address); `url` is the address to show or copy. */
export type StoreLink = { url: string; host: string; href: string };

/**
 * A store address's active custom domain, read once per request per subdomain:
 * the header link (the selected store's subdomain) and getSiteData
 * (`sellers.subdomain`) usually ask for the same one. Per request only (React
 * cache()), never across requests.
 */
export const findCustomDomainForSubdomain = cache((subdomain: string) => findActiveCustomDomainForSubdomain(subdomain));

/**
 * Public address of the store selected in the sidebar (its active custom
 * domain, else {subdomain}.tallaby.com), for the header and home greeting links.
 * Display only: getSellerStores only ever returns this seller's stores.
 */
export const getSelectedStoreLink = cache(async (): Promise<StoreLink | null> => {
  const { selected } = await getSellerStores();
  if (!selected?.subdomain) return null;
  const customDomain = await findCustomDomainForSubdomain(selected.subdomain).catch(() => null);
  return {
    url: storeUrl(selected.subdomain, customDomain),
    href: `/api/stores/${selected.id}/view`,
    host: storeHostname(selected.subdomain, customDomain),
  };
});

/**
 * The selected store's address only while visitors can open it: its website is published and the
 * seller's stores aren't offline for billing (docs/seller-top-up-rules.md §4). Null otherwise, so a
 * "Share your store link" action never hands out an offline store (F-145a). Display only.
 */
export const getLiveSelectedStoreUrl = cache(async (): Promise<string | null> => {
  const [{ selected }, lock] = await Promise.all([getSellerStores(), currentOrderLock()]);
  if (selected?.siteStatus !== "published" || lock.storeOffline) return null;
  return (await getSelectedStoreLink().catch(() => null))?.url ?? null;
});

/**
 * `getLiveSelectedStoreUrl` for one of the session seller's stores by id (a
 * `/stores/<id>/…` page): null for a store that is not this seller's (getSellerStores
 * only ever returns this seller's stores), offline or with no address. Display only.
 */
export const getLiveStoreUrl = cache(async (storeId: string): Promise<string | null> => {
  const [{ stores }, lock] = await Promise.all([getSellerStores(), currentOrderLock()]);
  const store = stores.find((s) => s.id === storeId);
  if (!store?.subdomain || store.siteStatus !== "published" || lock.storeOffline) return null;
  const customDomain = await findCustomDomainForSubdomain(store.subdomain).catch(() => null);
  return storeUrl(store.subdomain, customDomain);
});
