import { cookies, headers } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookieDomainForHost } from "@workspace/lib/storefront/cookie-domain";

/**
 * The session is shared with the other tallaby.com sites (`.tallaby.com`), so
 * these options must match theirs (apps/dashboard/supabase/server.ts).
 */
export function sessionCookieOptions(options: CookieOptions, host: string | null): CookieOptions {
  const production = process.env.NODE_ENV !== "development";
  return { ...options, domain: cookieDomainForHost(host), sameSite: "lax", secure: production, httpOnly: production };
}

/** Names this app in Supabase's logs. */
export const CLIENT_INFO = { headers: { "x-client-info": "tallaby-freelancers" } };

/** For server components, actions and route handlers. */
export async function createClient() {
  const [store, requestHeaders] = await Promise.all([cookies(), headers()]);
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: CLIENT_INFO,
    cookies: {
      getAll: () => store.getAll(),
      setAll(all) {
        try {
          for (const { name, value, options } of all) store.set(name, value, sessionCookieOptions(options, requestHeaders.get("host")));
        } catch {
          // A server component can't write cookies; the proxy already refreshed them.
        }
      },
    },
  });
}
