// A server-only helper (it reads next/headers), not a server action: no "use server".
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const createClient = async () => {
  const cookieStore = await cookies();
  const hostname = process.env.NEXT_PUBLIC_ROOT_DOMAIN;
  const isDevelopment = process.env.NODE_ENV === "development";

  const cookieDomain = isDevelopment ? "localhost" : `.${hostname}`;

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // Names this app in Supabase's edge logs (docs/plans/auth-calls-reduction.md step 1).
      global: { headers: { "x-client-info": "tallaby-dashboard" } },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, {
                ...options,
                domain: cookieDomain,
                sameSite: isDevelopment ? "strict" : "lax",
                secure: !isDevelopment,
                httpOnly: !isDevelopment,
              });
            });
          } catch (error) {
            console.error(error);

            // The `set` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    }
  );
};
