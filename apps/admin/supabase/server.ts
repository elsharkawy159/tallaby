import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import {
  getAdminAuthCookieOptions,
  mergeAdminAuthCookieOptions,
} from "./auth-cookie-options";
import { createTimeoutFetch } from "./fetch-with-timeout";

export const createClient = async () => {
  const cookieStore = await cookies();
  // Reading a session compares its expiry with Date.now(). Cookies resolve in the App Shell
  // prerender (partialPrefetching), so without this the clock is read there and every page warns.
  await io();

  return createServerClient(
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
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, mergeAdminAuthCookieOptions(options));
            });
          } catch {
            // The `set` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    },
  );
};
