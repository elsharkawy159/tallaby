import { hostnameOf, isPlatformHost, storeRootDomain } from "./index";

/**
 * The `domain` for Supabase auth cookies on a request to `host`.
 *
 * On tallaby.com and its subdomains the session is shared through
 * `.tallaby.com`. Stores on their own root (`faster.mytallaby.com`, set by
 * NEXT_PUBLIC_STORE_ROOT_DOMAIN) share theirs through `.mytallaby.com`: a
 * browser never lets one root set cookies for the other. A seller's own domain
 * (faster-eg.com) can't read or set either, so it gets host-only cookies (no
 * domain) and its own session.
 * Omitted in development too: an empty domain makes browsers drop the cookie.
 */
export function cookieDomainForHost(host: string | null | undefined): string | undefined {
  if (process.env.NODE_ENV === "development") return undefined;
  if (!isPlatformHost(host)) return undefined;
  if (process.env.NEXT_PUBLIC_STORE_ROOT_DOMAIN) {
    const storeRoot = hostnameOf(storeRootDomain());
    const hostname = hostnameOf(host);
    if (storeRoot && (hostname === storeRoot || hostname.endsWith(`.${storeRoot}`))) return `.${storeRoot}`;
  }
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN;
  return root ? `.${root}` : undefined;
}
