import type { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isOutage, saysNothing } from "@/lib/auth/unreachable.lib";
import { CLIENT_INFO, sessionCookieOptions } from "./server";

/**
 * Refreshes the session on top of `response` (next-intl's rewrite or redirect)
 * and says whether there is one, or null when Supabase couldn't say. Pages and
 * actions check again themselves: this only decides redirects.
 */
export async function refreshSession(request: NextRequest, response: NextResponse): Promise<boolean | null> {
  const host = request.headers.get("host");
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: CLIENT_INFO,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(all) {
        for (const { name, value } of all) request.cookies.set(name, value);
        // The page rendered for this request must see the new cookies too: next-intl's
        // response already carries a copy of the request headers, so update that copy.
        const overridden = response.headers.get("x-middleware-override-headers");
        if (overridden !== null) {
          response.headers.set("x-middleware-request-cookie", request.cookies.toString());
          if (!overridden.split(",").includes("cookie")) response.headers.set("x-middleware-override-headers", overridden ? `${overridden},cookie` : "cookie");
        }
        for (const { name, value, options } of all) response.cookies.set(name, value, sessionCookieOptions(options, host));
      },
    },
  });
  try {
    const { data, error } = await supabase.auth.getClaims();
    if (saysNothing(error)) return null;
    return !error && Boolean(data?.claims.sub);
  } catch (thrown) {
    return isOutage(thrown) ? null : false;
  }
}
