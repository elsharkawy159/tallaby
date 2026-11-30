import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { cookieDomainForHost } from "@workspace/lib/storefront/cookie-domain";
import { readAuthClaimsUser, type AuthClaimsUser } from "@/lib/auth/claims-user.lib";

/** Strips a leading locale prefix (`/en`, or `/ar`: the prefixed language of an
 * English-default store) so path checks below work the same under `/auth`,
 * `/en/auth` and `/ar/auth`. Redirects keep the prefix the visitor used. */
function stripLocalePrefix(pathname: string): string {
  for (const locale of routing.locales) {
    if (pathname === `/${locale}`) return "/";
    if (pathname.startsWith(`/${locale}/`)) return pathname.slice(locale.length + 1);
  }
  return pathname;
}

/**
 * Runs Supabase session refresh on top of an existing response (produced by
 * next-intl's middleware in proxy.ts), so the locale rewrite/headers survive
 * alongside the auth cookies. Uses the getAll/setAll cookie adapter so cookies
 * are layered onto `response` in place instead of replacing it.
 */
export async function updateSession(
  request: NextRequest,
  response: NextResponse
) {
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          const isDevelopment = process.env.NODE_ENV === "development";
          const cookieDomain = cookieDomainForHost(request.headers.get("host"));
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, {
              ...options,
              ...(cookieDomain ? { domain: cookieDomain } : {}),
              sameSite: "lax",
              secure: !isDevelopment,
            })
          );
        },
      },
      // Names this app in Supabase's edge logs (auth-calls-reduction.md step 1).
      global: { headers: { "x-client-info": "tallaby-ecommerce" } },
    }
  );

  const pathname = stripLocalePrefix(request.nextUrl.pathname);

  // IMPORTANT: always load the session here (do not remove the auth call
  // below). It refreshes an expiring session and writes the new cookies
  // through setAll above; without it users get randomly logged out.
  //
  // Only /onboarding, /auth and /profile decide anything on who is signed in
  // (the redirects below). They use getClaims(), which loads the session
  // through getSession() (same refresh) and then verifies the access token:
  // locally against the cached JWKS with an asymmetric signing key, with one
  // Auth call while the project still uses the legacy shared secret. Every
  // other path only needs the refresh, so it calls getSession() alone: no
  // Auth call unless the token is expiring (docs/plans/auth-calls-reduction.md
  // step 3). The session's user object is never read here. The render's own
  // checks (lib/auth/current-user.ts) stay the authorization step.
  const needsIdentity =
    pathname === "/onboarding" || pathname === "/auth" || pathname.startsWith("/profile");
  let user: AuthClaimsUser | null = null;
  if (needsIdentity) {
    user = await readAuthClaimsUser(supabase);
  } else {
    try {
      await supabase.auth.getSession();
    } catch {
      // A failed refresh leaves the visitor as they were; nothing is decided here.
    }
  }
  const localePrefix = pathname === request.nextUrl.pathname
    ? ""
    : request.nextUrl.pathname.slice(0, request.nextUrl.pathname.length - pathname.length);

  function redirectWithinLocale(targetPathname: string, extra?: (url: URL) => void) {
    const url = request.nextUrl.clone();
    url.pathname = `${localePrefix}${targetPathname}`;
    extra?.(url);
    const redirectResponse = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    return redirectResponse;
  }

  // Redirect authenticated sellers from /onboarding to dashboard
  if (user && pathname === "/onboarding" && user?.user_metadata?.is_seller) {
    return NextResponse.redirect("https://dashboard.tallaby.com/");
  }

  // Redirect authenticated users away from login page
  if (user && pathname === "/auth") {
    return redirectWithinLocale("/");
  }

  // Redirect unauthenticated users without a guest session away from profile
  if (!user && pathname.startsWith("/profile") && !pathname.startsWith("/error")) {
    const hasGuestSession = Boolean(request.cookies.get("guest_uid")?.value);

    if (!hasGuestSession) {
      return redirectWithinLocale("/auth", (url) => {
        url.searchParams.set("redirect", pathname);
      });
    }
  }

  // IMPORTANT: You *must* return the response object as it is (aside from
  // the cookie mutations above). If you're creating a new response object
  // make sure to carry over the cookies, or you may break the user's session.

  return response;
}
