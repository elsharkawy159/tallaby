/**
 * Request routing for Tallaby Souq (souq.<root>, F-118c), used by proxy.ts.
 * Souq pages live under `app/[locale]/(souq)/souq-site` and are only reachable
 * through the Souq host:
 *
 *   souq.tallaby.com/            → /ar/souq-site
 *   souq.tallaby.com/p/ward/x    → /ar/souq-site/p/ward/x
 *   souq.tallaby.com/en/p/ward/x → /en/souq-site/p/ward/x
 *   souq.tallaby.com/ar/c/x      → 308 to /c/x (Arabic has no prefix)
 *
 * A category, store or deals page with no filter, sort or page (parameters
 * Souq ignores, such as utm_* or fbclid, don't count) goes to its ISR twin
 * under `cached/`, so the clean URL is served from the cache; any other
 * query goes to the dynamic page:
 *
 *   souq.tallaby.com/c/fashion             → /ar/souq-site/cached/c/fashion
 *   souq.tallaby.com/c/fashion?sort=newest → /ar/souq-site/c/fashion?sort=newest
 *
 * A public request for a `cached/` path is a 404.
 *
 * `/robots.txt` and `/sitemap.xml` go to Souq's own crawl files
 * (`souq-site/robots.txt`, `souq-site/sitemap-index`, F-118g); `/en/robots.txt`,
 * `/en/sitemap.xml` and the internal `/sitemap-index` are 404s.
 *
 * No session refresh: Souq has no sign-in, so its pages stay cacheable.
 * No X-Robots-Tag: each page's robots meta decides, from the `souq_indexable`
 * switch (lib/souq/souq-seo.lib.ts; noindex, follow while it is off).
 */

import { NextResponse, type NextRequest } from "next/server";
import { isIndexableSouqQuery, parseSouqQuery } from "@workspace/lib/souq";
import { routing } from "@/i18n/routing";

export const SOUQ_SEGMENT = "souq-site";
/** The folder of the clean listing URLs' ISR twins (app/[locale]/(souq)/souq-site/cached). */
export const SOUQ_CACHED_SEGMENT = "cached";

const CACHED_LISTING = /^\/(?:c\/[^/]+|s\/[^/]+|deals|stores)$/;

/** The path under souq-site for a public Souq path: its ISR twin when the query changes nothing. */
export function souqInternalPath(rest: string, searchParams: URLSearchParams): string {
  if (CACHED_LISTING.test(rest) && isIndexableSouqQuery(parseSouqQuery(searchParams))) {
    return `/${SOUQ_CACHED_SEGMENT}${rest}`;
  }
  return rest;
}

function isCachedTwinPath(rest: string): boolean {
  return rest === `/${SOUQ_CACHED_SEGMENT}` || rest.startsWith(`/${SOUQ_CACHED_SEGMENT}/`);
}

/** `/souq-site/...` with or without a locale prefix: internal-only paths. */
export function isInternalSouqPath(pathname: string): boolean {
  const pattern = new RegExp(`^/(?:(?:${routing.locales.join("|")})/)?${SOUQ_SEGMENT}(?:/|$)`);
  return pattern.test(pathname);
}

function prefixed(pathname: string, locale: string): string | null {
  if (pathname === `/${locale}`) return "";
  if (pathname.startsWith(`/${locale}/`)) return pathname.slice(locale.length + 1);
  return null;
}

/** Public crawl files → their route under souq-site (a folder named `sitemap.xml` is a metadata route; see STORE_CRAWL_ROUTES). */
const SOUQ_CRAWL_ROUTES: Record<string, string> = {
  "/robots.txt": "/robots.txt",
  "/sitemap.xml": "/sitemap-index",
};

/** Paths under souq-site that only the crawl-file rewrite may reach. */
const CRAWL_ROUTE_PATHS = new Set(["/robots.txt", "/sitemap.xml", "/sitemap-index"]);

export function routeSouqRequest(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const crawlRoute = SOUQ_CRAWL_ROUTES[pathname];
  if (crawlRoute) return NextResponse.rewrite(new URL(`/ar/${SOUQ_SEGMENT}${crawlRoute}`, request.url));

  // Arabic is the unprefixed default: /ar/... goes to the plain address.
  const arabic = prefixed(pathname, "ar");
  if (arabic !== null) return NextResponse.redirect(new URL(`${arabic || "/"}${search}`, request.url), 308);

  const english = prefixed(pathname, "en");
  const locale = english !== null ? "en" : "ar";
  const rest = english !== null ? english : pathname === "/" ? "" : pathname;
  // The ISR twins are reached only through their clean URL, the crawl routes only as /robots.txt and /sitemap.xml.
  if (isCachedTwinPath(rest) || CRAWL_ROUTE_PATHS.has(rest)) return new NextResponse(null, { status: 404 });
  const internal = souqInternalPath(rest, request.nextUrl.searchParams);
  // A fresh URL, not nextUrl.clone() (see routeStorefrontRequest).
  const url = new URL(`/${locale}/${SOUQ_SEGMENT}${internal}${search}`, request.url);
  // Server actions resolve their locale from this header (see i18n/request.ts).
  const headers = new Headers(request.headers);
  headers.set("X-NEXT-INTL-LOCALE", locale);
  return NextResponse.rewrite(url, { request: { headers } });
}
