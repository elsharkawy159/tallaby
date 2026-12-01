/**
 * Request routing for Tallaby Souq (souq.<root>, F-118c), used by proxy.ts.
 * Souq pages live under `app/[locale]/(souq)/souq-site` and are only reachable
 * through the Souq host:
 *
 *   souq.tallaby.com/            → /ar/souq-site
 *   souq.tallaby.com/c/fashion   → /ar/souq-site/c/fashion
 *   souq.tallaby.com/en/c/x      → /en/souq-site/c/x
 *   souq.tallaby.com/ar/c/x      → 308 to /c/x (Arabic has no prefix)
 *
 * No session refresh: Souq has no sign-in, so its pages stay cacheable.
 * Every response is noindex for now; F-118g replaces SOUQ_ROBOTS (and the
 * robots.txt / sitemap.xml fall-through to the same rewrite) with the
 * `souq_indexable` switch.
 */

import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";

export const SOUQ_SEGMENT = "souq-site";
export const SOUQ_ROBOTS = "noindex, nofollow";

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

export function routeSouqRequest(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const response = respond(request, pathname, search);
  response.headers.set("X-Robots-Tag", SOUQ_ROBOTS);
  return response;
}

function respond(request: NextRequest, pathname: string, search: string): NextResponse {
  // Arabic is the unprefixed default: /ar/... goes to the plain address.
  const arabic = prefixed(pathname, "ar");
  if (arabic !== null) return NextResponse.redirect(new URL(`${arabic || "/"}${search}`, request.url), 308);

  const english = prefixed(pathname, "en");
  const locale = english !== null ? "en" : "ar";
  const rest = english !== null ? english : pathname === "/" ? "" : pathname;
  // A fresh URL, not nextUrl.clone() (see routeStorefrontRequest).
  const url = new URL(`/${locale}/${SOUQ_SEGMENT}${rest}${search}`, request.url);
  // Server actions resolve their locale from this header (see i18n/request.ts).
  const headers = new Headers(request.headers);
  headers.set("X-NEXT-INTL-LOCALE", locale);
  return NextResponse.rewrite(url, { request: { headers } });
}
