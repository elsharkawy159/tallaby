import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { requestedLink, updateSession } from "@/supabase/middleware";
import { AFTER_SIGNUP_HEADER } from "@/lib/auth/after-signup.lib";
import { LOCALE_COOKIE, defaultLocale, resolveLocale } from "@/i18n/config";
import { routing } from "@/i18n/routing";
import { englishPreferenceRedirect, LOCALE_PREFERENCE_REDIRECT_HEADERS } from "@/lib/i18n/locale-preference.lib";
import { REFERRAL_COOKIE, referralCookieOptions, referralCookieToSet } from "@workspace/lib/referrals";
import { rememberOrigin } from "@workspace/lib/sales/origin";
import { applyCsp, builderCsp, cspOriginOf, isStoreEditorPath } from "@workspace/lib/security/csp";

/** Arabic unprefixed (rewritten to /ar/...), English under /en; never writes a cookie (i18n/routing.ts). */
const handleI18nRouting = createMiddleware(routing);

/**
 * Root files outside app/[locale] that still pass through this proxy (the
 * matcher skips api/, sw.js, offline.html, manifest, robots, sitemap and images). They get
 * the session step only, exactly as before [locale]; the locale rewrite would
 * send them to /ar/... and 404.
 */
function skipsLocaleRouting(pathname: string): boolean {
  return pathname.startsWith("/.well-known/") || pathname === "/favicon.ico";
}

async function route(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  if (skipsLocaleRouting(pathname)) return updateSession(request, NextResponse.next({ request }));

  // A seller who chose English opening an unprefixed (Arabic) URL, e.g. from
  // an email or push (plan §5.1). Before the session step, so a signed-out
  // seller lands on /en/login next.
  const english = englishPreferenceRedirect({
    method: request.method,
    pathname,
    search,
    headers: request.headers,
    localeCookie: request.cookies.get(LOCALE_COOKIE)?.value ?? null,
  });
  if (english) {
    const redirect = NextResponse.redirect(new URL(english, request.url), 307);
    for (const [key, value] of Object.entries(LOCALE_PREFERENCE_REDIRECT_HEADERS)) redirect.headers.set(key, value);
    return redirect;
  }

  // The (main) layout can't see the URL: its gate keeps the theme (or the app, or the freelancer) when it sends an account with no store to /signup.
  const link = requestedLink(request.nextUrl);
  if (link) request.headers.set(AFTER_SIGNUP_HEADER, link);
  else request.headers.delete(AFTER_SIGNUP_HEADER);

  return updateSession(request, handleI18nRouting(request));
}

/** Its canvas and preview frames inherit it; the Supabase storage host is framed by a video-file playlist. */
const BUILDER_CSP = builderCsp([cspOriginOf(process.env.NEXT_PUBLIC_SUPABASE_URL)].filter((o): o is string => o !== null));

export async function proxy(request: NextRequest) {
  // if (
  //   process.env.NEXT_PUBLIC_MAINTENANCE_MODE &&
  //   request.nextUrl.pathname !== "/maintenance"
  // ) {
  //   return NextResponse.redirect(new URL("/maintenance", request.url));
  // }

  const response = await route(request);

  // Arabic is the default; only an explicit choice (the language switcher)
  // changes it. Missing or unknown values are reset to the default.
  const localeFromCookie = request.cookies.get(LOCALE_COOKIE)?.value;
  if (resolveLocale(localeFromCookie) !== localeFromCookie) {
    response.cookies.set(LOCALE_COOKIE, defaultLocale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365, // 1 year
    });
  }

  // Affiliate link (F-37): remember ?ref= for 60 days; the first link wins.
  const referral = referralCookieToSet(request.nextUrl.searchParams.get("ref"), request.cookies.get(REFERRAL_COOKIE)?.value, request.nextUrl.searchParams.get("l"));
  if (referral) response.cookies.set(REFERRAL_COOKIE, referral, referralCookieOptions(process.env.REFERRAL_COOKIE_DOMAIN));

  // The first page they open, and an employee's ?ref= (F-202d).
  if (!skipsLocaleRouting(request.nextUrl.pathname)) rememberOrigin(request, response);

  // Builder CSP (F-101, lib/security/csp.lib.ts): the editor page only, both locales.
  if (isStoreEditorPath(request.nextUrl.pathname)) applyCsp(response.headers, BUILDER_CSP);

  return response;
}

export const config = {
  // api/, sw.js, offline.html, manifest, robots, sitemap and images live outside
  // app/[locale] and never reach the proxy (see skipsLocaleRouting for the rest).
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.png|robots.txt|sitemap.xml|manifest.webmanifest|sw.js|offline.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
