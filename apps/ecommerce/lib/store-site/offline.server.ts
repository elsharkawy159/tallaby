import type { Metadata } from "next";
import { isStorefrontOfflineForVisitors, resolveStorefront, type Storefront } from "@/lib/storefront.server";
import { getStorefrontSite } from "./preview.server";

/**
 * Offline stores: never published (`stores.site_status` = 'draft', every new
 * store) or switched off by the seller ("Website live" off; 'unpublished').
 * Every storefront route of the store shows the "store offline" page instead
 * of its content, and is never indexed. A verified "Preview on my store"
 * session (P4-08) still sees the draft, so the seller can keep building while
 * the store is offline.
 *
 * A published store is public for everyone, whether or not its seller is
 * activated (ROADMAP.md F-84, owner 2026-11-09; the private store of F-76 is gone),
 * with one exception: a seller who is still not activated when their trial days
 * run out (orderGraceDays: 14, 7 or 3) has every store offline the same
 * way (`isStoreBillingOffline`, owner 2026-11-17, docs/seller-top-up-rules.md). That page says the website
 * has expired and lets the owner sign in (F-190); it never mentions money.
 */

/** Robots for an offline store: kept out of search entirely. */
export const STORE_OFFLINE_ROBOTS = { index: false, follow: false } as const;

/** Metadata for any page of an offline store (the layout supplies the title). */
export const STORE_OFFLINE_METADATA: Metadata = { robots: STORE_OFFLINE_ROBOTS };

/** Whether this request must show the store-offline page instead of the store. */
export async function isStoreOfflineForRequest(
  store: Pick<Storefront, "id" | "storeId" | "subdomain" | "siteStatus" | "sellerCreatedAt">,
): Promise<boolean> {
  if (!(await isStorefrontOfflineForVisitors(store))) return false;
  const { preview } = await getStorefrontSite(store.id, store.storeId, store.subdomain);
  return preview !== "active";
}

/**
 * For a page under `storefront/[subdomain]`: true when the store is offline
 * for this request. The page then renders nothing (the layout shows the
 * offline page) and must not redirect or 404 on missing builder content.
 */
export async function isSubdomainOfflineForRequest(subdomain: string): Promise<boolean> {
  return isStoreOfflineForRequest(await resolveStorefront(subdomain));
}
