import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { localePath, LOCALE_COOKIE, routing, type AppLocale } from "@/i18n/routing";
import { askedPage, nextPath, SIDE_COOKIE, signInHref } from "@/lib/auth/next-path.lib";
import { pageRedirect } from "@/lib/auth/page-access.lib";
import { englishRedirect } from "@/lib/i18n/english-redirect.lib";
import { refreshSession } from "@/supabase/proxy";

const handleI18n = createMiddleware(routing);

function splitLocale(pathname: string): { locale: AppLocale; path: string } {
  const locale = routing.locales.find((code) => pathname === `/${code}` || pathname.startsWith(`/${code}/`));
  return locale ? { locale, path: pathname.slice(locale.length + 1) || "/" } : { locale: routing.defaultLocale, path: pathname };
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const english = englishRedirect({ method: request.method, pathname, search, headers: request.headers, locale: request.cookies.get(LOCALE_COOKIE)?.value });
  if (english) return NextResponse.redirect(new URL(english, request.url), { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });

  const response = handleI18n(request);
  const signedIn = await refreshSession(request, response);
  // We don't know: the page itself says so, instead of a sign-in page that wouldn't work either.
  if (signedIn === null) return response;
  const { locale, path } = splitLocale(pathname);
  const target = pageRedirect(path, signedIn, request.nextUrl.searchParams);
  // Only page views are redirected: a form sent after the session ended must get its answer ("sign in again"), not vanish.
  if (!target || !["GET", "HEAD"].includes(request.method)) return response;

  // Someone who is already signed in goes on to where the sign-in page was leading.
  // Someone who has to sign in first comes back to the page they asked for, when it is one of `askedPage`'s.
  const to = target === "/overview" ? nextPath(request.nextUrl.searchParams.get("next")) : signInHref(target, askedPage(path));
  // Last in the team: only the database knows whether they still work here, so api/auth/home decides.
  const home = to === "/overview" && request.cookies.get(SIDE_COOKIE)?.value === "team";
  const redirect = NextResponse.redirect(new URL(home ? `/api/auth/home?locale=${locale}` : localePath(to, locale), request.url));
  // A session refreshed on the way (or an ended one) must still reach the browser.
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  // Not for api/, the links partners share (go/), Next's own files, or anything with a file extension.
  matcher: ["/((?!api/|go/|_next/|.*\\.[a-zA-Z0-9]+$).*)"],
};
