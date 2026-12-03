import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  getAdminAuthCookieOptions,
  mergeAdminAuthCookieOptions,
} from "./auth-cookie-options";
import { createTimeoutFetch } from "./fetch-with-timeout";
import { adminCache } from "../lib/auth/admin-cache.lib";
import { canUseBuilder, isBuilderPath } from "../lib/auth/builder-paths.lib";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: getAdminAuthCookieOptions(),
      // x-client-info names this app in Supabase's edge logs
      // (docs/plans/auth-calls-reduction.md step 1). Lower case on purpose:
      // @supabase/ssr overwrites "X-Client-Info".
      global: {
        fetch: createTimeoutFetch(),
        headers: { "x-client-info": "tallaby-admin" },
      },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(
              name,
              value,
              mergeAdminAuthCookieOptions(options),
            ),
          );
        },
      },
    },
  );

  // Do not run code between createServerClient and the auth check below. A
  // simple mistake could make it very hard to debug issues with users being
  // randomly logged out.

  // IMPORTANT: DO NOT REMOVE the getClaims() call below. It refreshes an
  // expiring session through getSession() (cookies written by setAll above,
  // as getUser() did), then verifies the access token locally against the
  // cached JWKS when the project signs with asymmetric keys; with a symmetric
  // key it makes one Auth call, as getUser() did
  // (docs/plans/auth-calls-reduction.md step 3). The proxy only decides
  // redirects: admin pages and actions still check the admin with getUser()
  // in lib/auth/admin-auth.ts.

  const isPublicPath =
    request.nextUrl.pathname.startsWith("/login") ||
    request.nextUrl.pathname.startsWith("/auth") ||
    request.nextUrl.pathname.startsWith("/error");

  // Both Supabase calls below are bounded by createTimeoutFetch, but a
  // timeout still rejects the promise — without this try/catch, an
  // unreachable/slow Supabase project turned every navigation into an
  // uncaught rejection (Next's generic error page) instead of a redirect.
  // Fail closed: an error, a throw (getClaims() also rethrows non-auth errors,
  // e.g. a failed JWKS fetch) or claims without a `sub` read as "no session".
  let userId: string | null = null;
  try {
    const { data, error } = await supabase.auth.getClaims();
    const sub = data?.claims?.sub;
    userId = !error && typeof sub === "string" && sub !== "" ? sub : null;
  } catch (error) {
    console.error("[admin-auth] auth.getClaims() failed:", error);
  }

  if (!userId && !isPublicPath) {
    // no user, potentially respond by redirecting the user to the login page
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Previously this only checked that SOME Supabase session existed — any
  // authenticated marketplace user (a customer, a seller) could reach the
  // entire admin app. Mirrors the role check in
  // apps/admin/lib/auth/admin-auth.ts:getCurrentAdminUser, duplicated here
  // (rather than imported) because middleware/proxy cannot use Drizzle —
  // it runs the lightweight supabase-js client only.
  if (userId && !isPublicPath) {
    let role: string | null = adminCache.get(userId);
    let isAdmin = role !== null;
    if (!isAdmin) {
      try {
        // PostgREST queries the literal column name — the real column is
        // is_verified (snake_case), not isVerified. The unaliased select
        // matched nothing, so `profile.isVerified` was always undefined and
        // every login (including a real admin) was redirected as forbidden.
        const { data: profile } = await supabase
          .from("users")
          .select("role, isVerified:is_verified")
          .eq("id", userId)
          .single();

        role = profile?.role ?? null;
        const adminRoles = ["admin", "super_admin", "moderator"];
        isAdmin = Boolean(
          profile && adminRoles.includes(profile.role) && profile.isVerified,
        );
        if (isAdmin && role) adminCache.set(userId, role);
      } catch (error) {
        console.error("[admin-auth] admin profile lookup failed:", error);
      }
    }

    if (!isAdmin) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("error", "forbidden");
      return NextResponse.redirect(url);
    }

    // The website builder edits sellers' sites: write roles only (a moderator goes home).
    if (isBuilderPath(request.nextUrl.pathname) && !canUseBuilder(role)) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  // If you're creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you may be causing the browser and server to go out
  // of sync and terminate the user's session prematurely!

  return supabaseResponse;
}
