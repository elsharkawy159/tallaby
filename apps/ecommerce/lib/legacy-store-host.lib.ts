import { storeUrl } from "@workspace/lib/storefront";

/**
 * Old store addresses (`faster.tallaby.com`) once stores moved to their own
 * root (`faster.mytallaby.com`, NEXT_PUBLIC_STORE_ROOT_DOMAIN; owner,
 * 2026-12-16). proxy.ts answers every request on such a host, pages and
 * `/api/*` alike, with a redirect to the same path and query on the store's
 * current address. Which hosts are legacy: legacyStoreSubdomainFromHost.
 */

/** A route handler path (`/api/…`): outside the locale routing and its store page rules. */
export function isApiPath(pathname: string): boolean {
  return pathname.startsWith("/api/");
}

/**
 * 301 for GET and HEAD (search engines move the address over). Any other
 * method gets 308, which keeps the method and the body: a payment gateway's
 * POST back to `/api/store-payments/return` must arrive as a POST.
 */
export function legacyRedirectStatus(method: string): 301 | 308 {
  const m = method.toUpperCase();
  return m === "GET" || m === "HEAD" ? 301 : 308;
}

/**
 * Where `<subdomain>.<platform root><pathAndQuery>` lives now. A page goes
 * straight to the store's active custom domain when it has one (one hop
 * instead of two: the new subdomain would 308 there too). An API path always
 * goes to the new subdomain, which serves its route handlers itself, as the
 * subdomain always has. A label that is no store still goes to the new
 * subdomain, which shows its usual not-found.
 */
export function legacyStoreRedirectTarget(
  subdomain: string,
  pathAndQuery: string,
  customDomain: string | null | undefined,
): string {
  const path = pathAndQuery.startsWith("/") ? pathAndQuery : `/${pathAndQuery}`;
  const domain = isApiPath(path) ? null : customDomain;
  return `${storeUrl(subdomain, domain)}${path}`;
}

/**
 * Headers of the redirect. Pages: kept a day by browsers and the CDN, so a
 * store that later adds or drops a custom domain is followed within a day.
 * API paths (payment returns, unsubscribe links with tokens): never stored.
 */
export function legacyRedirectHeaders(pathname: string): Record<string, string> {
  return isApiPath(pathname) ? { "Cache-Control": "no-store" } : { "Cache-Control": "public, max-age=86400" };
}
