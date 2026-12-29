import { createServerClient } from "@supabase/ssr";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { afterSignupPath } from "@/lib/auth/after-signup.lib";
import { freelancerLinkPath, type FreelancerLinkPath } from "@/app/[locale]/(main)/freelancers/freelancer-link.lib";
import { themeLinkPath, USE_THEME_PATH, type ThemeLinkPath } from "@/app/[locale]/(main)/themes/use/use-theme.lib";
import { INSTALL_APP_PATH, installLinkPath, type InstallLinkPath } from "@/app/[locale]/apps/install/install-app.lib";
import { routing } from "@/i18n/routing";

/** "/en/orders" → { prefix: "/en", path: "/orders" }; "/orders" → { prefix: "", path: "/orders" }.
 * "/ar/…" gets an empty prefix: Arabic is unprefixed, so redirects go straight to the Arabic URL. */
function splitLocalePrefix(pathname: string): { prefix: string; path: string } {
  for (const locale of routing.locales) {
    const prefix = `/${locale}`;
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return {
        prefix: locale === routing.defaultLocale ? "" : prefix,
        path: pathname.slice(prefix.length) || "/",
      };
    }
  }
  return { prefix: "", path: pathname };
}

/**
 * The canonical "use this theme" (themes.tallaby.com, F-122c), "install this
 * app" (apps.tallaby.com, F-124) or freelancer (talent.tallaby.com, F-189b) link this URL asks for, without the locale or
 * the rest of its query, or null.
 */
export function requestedLink(url: { pathname: string; searchParams: URLSearchParams }): ThemeLinkPath | InstallLinkPath | FreelancerLinkPath | null {
  const { path } = splitLocalePrefix(url.pathname);
  if (path === INSTALL_APP_PATH) return installLinkPath({ app: url.searchParams.get("app") });
  if (path !== USE_THEME_PATH) return freelancerLinkPath(path);
  return themeLinkPath({ theme: url.searchParams.get("theme"), edition: url.searchParams.get("edition") });
}

/**
 * Refreshes the Supabase session on top of `response` (next-intl's rewrite or
 * pass-through from proxy.ts, or a plain NextResponse.next), so the locale
 * rewrite and headers survive alongside the auth cookies.
 */
export async function updateSession(request: NextRequest, response: NextResponse) {

  const isDevelopment = process.env.NODE_ENV === "development";
  const cookieDomain = isDevelopment
    ? "localhost"
    : `.${process.env.NEXT_PUBLIC_ROOT_DOMAIN}`;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // Names this app in Supabase's edge logs (docs/plans/auth-calls-reduction.md step 1).
      global: { headers: { "x-client-info": "tallaby-dashboard" } },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          // Pages rendered for this request see the refreshed cookies, as
          // NextResponse.next({ request }) did before: the passed response
          // forwards the request headers, so update its copy of the cookie.
          const overridden = response.headers.get("x-middleware-override-headers");
          if (overridden !== null) {
            response.headers.set("x-middleware-request-cookie", request.cookies.toString());
            if (!overridden.split(",").includes("cookie")) {
              response.headers.set("x-middleware-override-headers", overridden ? `${overridden},cookie` : "cookie");
            }
          }

          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, {
              ...options,
              domain: cookieDomain,
              sameSite: isDevelopment ? "strict" : "lax",
              secure: !isDevelopment,
              httpOnly: !isDevelopment,
            })
          );
        },
      },
    }
  );

  // getClaims() refreshes an expiring session through getSession() (cookies
  // written by setAll above, as getUser() did), then verifies the access token
  // locally against the cached JWKS when the project signs with asymmetric
  // keys; with a symmetric key it calls the Auth server itself. The render's
  // getUser() (lib/auth/session.server.ts) stays the authoritative check, so
  // the proxy only decides redirects (docs/plans/dashboard-performance.md A1).
  // getClaims() rethrows non-auth errors (e.g. a failed JWKS fetch); like a
  // failed getUser() before, anything but valid claims reads as signed out.
  let signedIn = false;
  try {
    const { data, error } = await supabase.auth.getClaims();
    signedIn = !error && typeof data?.claims?.sub === "string" && data.claims.sub !== "";
  } catch {
    signedIn = false;
  }

  const url = request.nextUrl;
  // Path checks use the path without its locale prefix; redirects keep the
  // English prefix the seller used (Arabic stays unprefixed).
  const { prefix, path } = splitLocalePrefix(url.pathname);

  // /signup works signed out (new account) and signed in (customer becoming a seller).
  // /roadmap is the public seller roadmap: anyone may read it; voting checks the seller server-side.
  const isPublic =
    path.startsWith("/login") ||
    path === "/signup" ||
    path.startsWith("/signup/") ||
    path === "/roadmap" ||
    path.startsWith("/.well-known/");
  if (!signedIn && !isPublic) {
    const login = new URL(`${prefix}/login`, request.url);
    // MCP consent (F-29b): come back to the same authorize request after signing in.
    if (path === "/oauth/authorize") login.searchParams.set("next", `${path}${url.search}`);
    // The AI Store Builder's link (F-54): back to the chat after signing in.
    // A hero intake (F-82d) keeps its id; anything else in the query is dropped.
    if (path === "/ai-builder") login.searchParams.set("next", afterSignupPath(`${path}${url.search}`) ?? path);
    // A theme, an app or a freelancer picked on themes., apps. or talent.tallaby.com (F-122c, F-124, F-189b): back to it after signing in or signing up.
    const link = requestedLink(url);
    if (link) login.searchParams.set("next", link);
    return NextResponse.redirect(login);
  }

  if (signedIn && path.startsWith("/login")) {
    return NextResponse.redirect(new URL(prefix || "/", request.url));
  }

  return response;
}
