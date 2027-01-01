import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { findOutsideSite, OUTSIDE_CHAT_SWITCH } from "@workspace/chat-agent";
import { isSwitchOnForRender } from "@workspace/lib/stores/switches/server";
import { localePath, LOCALE_COOKIE, routing, type AppLocale } from "@/i18n/routing";
import { pageRedirect } from "@/lib/auth/page-access.lib";
import { frameAncestors } from "@/lib/frame-rules.lib";
import { englishRedirect } from "@/lib/i18n/english-redirect.lib";
import { refreshSession } from "@/supabase/proxy";

const handleI18n = createMiddleware(routing);

/** The chat on other websites: which one may show it is known from its key, before the page is made. */
async function frame(request: NextRequest) {
  const site = await findOutsideSite(request.nextUrl.pathname.split("/")[2] ?? "");
  const response = NextResponse.next();
  response.headers.set("Content-Security-Policy", frameAncestors(site));
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

function splitLocale(pathname: string): { locale: AppLocale; path: string } {
  const locale = routing.locales.find((code) => pathname === `/${code}` || pathname.startsWith(`/${code}/`));
  return locale ? { locale, path: pathname.slice(locale.length + 1) || "/" } : { locale: routing.defaultLocale, path: pathname };
}

const isView = ({ method }: NextRequest) => ["GET", "HEAD"].includes(method);

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/frame/")) return frame(request);
  const { locale, path } = splitLocale(pathname);

  // Switched off: one page says "soon", and no form of the site works.
  if (!(await isSwitchOnForRender(OUTSIDE_CHAT_SWITCH)) && path !== "/soon") {
    return isView(request) ? NextResponse.redirect(new URL(localePath("/soon", locale), request.url), { headers: { "Cache-Control": "no-store" } }) : new NextResponse(null, { status: 404 });
  }

  const english = englishRedirect({ method: request.method, pathname, search, headers: request.headers, locale: request.cookies.get(LOCALE_COOKIE)?.value });
  if (english) return NextResponse.redirect(new URL(english, request.url), { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });

  const response = handleI18n(request);
  // Nobody may show the site itself inside theirs.
  response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
  if (path === "/soon") return response;
  const signedIn = await refreshSession(request, response);
  // We don't know: the page itself says so, instead of a sign-in page that wouldn't work either.
  if (signedIn === null) return response;
  const target = pageRedirect(path, signedIn, request.nextUrl.searchParams);
  // Only page views are redirected: a form sent after the session ended must get its answer, not vanish.
  if (!target || !isView(request)) return response;
  const redirect = NextResponse.redirect(new URL(localePath(target, locale), request.url));
  // A session refreshed on the way (or an ended one) must still reach the browser.
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  // The frame, and every page: not api/, Next's own files, or anything with a file extension.
  matcher: ["/frame/:path*", "/((?!api/|_next/|.*\\.[a-zA-Z0-9]+$).*)"],
};
