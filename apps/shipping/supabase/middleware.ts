import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PREFIXES = ["/login", "/auth", "/error"];

const isPublicPath = (pathname: string) =>
  PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));

const forbidden = (request: NextRequest) => {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("error", "forbidden");
  return NextResponse.redirect(url);
};

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // Names this app in Supabase's edge logs (docs/plans/auth-calls-reduction.md
      // step 1). Lower case on purpose: @supabase/ssr overwrites "X-Client-Info".
      global: { headers: { "x-client-info": "tallaby-shipping" } },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Do not run code between createServerClient and the auth check below.
  // IMPORTANT: DO NOT REMOVE this call. getClaims() refreshes an expiring
  // session through getSession() (cookies written by setAll above, as
  // getUser() did), then verifies the access token locally against the cached
  // JWKS when the project signs with asymmetric keys; with a symmetric key it
  // makes one Auth call, as getUser() did (docs/plans/auth-calls-reduction.md
  // step 3). The proxy only decides redirects: pages and actions still check
  // the user with getUser() in lib/auth.ts. An error, a throw (getClaims()
  // rethrows non-auth errors) or claims without a `sub` read as signed out.
  let userId: string | null = null;
  try {
    const { data, error } = await supabase.auth.getClaims();
    const sub = data?.claims?.sub;
    userId = !error && typeof sub === "string" && sub !== "" ? sub : null;
  } catch {
    userId = null;
  }

  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return supabaseResponse;
  }

  if (!userId) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // supabase-js goes through PostgREST, which queries literal column names —
  // the real columns are snake_case. An unaliased camelCase selector matches no
  // column and silently yields undefined, which previously locked every real
  // admin out of apps/admin. Keep the alias:column form.
  const { data: profile } = await supabase
    .from("users")
    .select("role, isVerified:is_verified, isSuspended:is_suspended")
    .eq("id", userId)
    .single();

  if (!profile || profile.isSuspended) {
    return forbidden(request);
  }

  const isRiderOnlyPath =
    pathname === "/rider" || pathname.startsWith("/rider/");

  if (profile.role === "driver") {
    if (pathname === "/rider") {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }

    if (pathname === "/") {
      const url = request.nextUrl.clone();
      url.pathname = "/rider";
      return NextResponse.rewrite(url);
    }

    // Riders only ever see their own deliveries.
    if (!isRiderOnlyPath) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return supabaseResponse;
  }

  if (profile.role === "admin") {
    if (!profile.isVerified) {
      return forbidden(request);
    }
    if (isRiderOnlyPath) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return supabaseResponse;
  }

  // Customers, sellers, support — no business in the shipping app.
  return forbidden(request);
}
