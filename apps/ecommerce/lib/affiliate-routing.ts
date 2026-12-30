/**
 * Request routing for affiliate.<root> (ROADMAP.md F-199), used by proxy.ts, like lib/souq-routing.ts.
 * One page in two languages, under `app/[locale]/(affiliate)/affiliate-site`, reachable only through its host:
 *
 *   affiliate.tallaby.com/    → /ar/affiliate-site
 *   affiliate.tallaby.com/en  → /en/affiliate-site
 *   affiliate.tallaby.com/ar  → 308 to / (Arabic has no prefix)
 *
 * Any other path is a 404. It holds one person's earnings: never indexed, never cached by a proxy.
 */

import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";

export const AFFILIATE_SEGMENT = "affiliate-site";

const PRIVATE_HEADERS = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "private, no-store", "Referrer-Policy": "same-origin", "X-Frame-Options": "DENY" };

/** `/affiliate-site` with or without a locale prefix: internal-only paths. */
export function isInternalAffiliatePath(pathname: string): boolean {
  return new RegExp(`^/(?:(?:${routing.locales.join("|")})/)?${AFFILIATE_SEGMENT}(?:/|$)`).test(pathname);
}

export function routeAffiliateRequest(request: NextRequest): NextResponse {
  const pathname = request.nextUrl.pathname.replace(/(.)\/$/, "$1");
  if (pathname === "/ar") return NextResponse.redirect(new URL("/", request.url), { status: 308, headers: PRIVATE_HEADERS });
  if (pathname !== "/" && pathname !== "/en") return new NextResponse(null, { status: 404, headers: PRIVATE_HEADERS });
  const locale = pathname === "/en" ? "en" : "ar";
  // Server actions resolve their locale from this header (see i18n/request.ts).
  const headers = new Headers(request.headers);
  headers.set("X-NEXT-INTL-LOCALE", locale);
  const response = NextResponse.rewrite(new URL(`/${locale}/${AFFILIATE_SEGMENT}${request.nextUrl.search}`, request.url), { request: { headers } });
  for (const [name, value] of Object.entries(PRIVATE_HEADERS)) response.headers.set(name, value);
  return response;
}
