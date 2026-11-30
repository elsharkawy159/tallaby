import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Who is signed in, read from the session's access token claims
 * (`auth.getClaims()`), not from the Auth server's user record.
 *
 * It holds only what the JWT carries. `identities`, `created_at`,
 * `last_sign_in_at`, `email_confirmed_at` and `confirmed_at` are deliberately
 * absent, so TypeScript stops any caller that needs them: those callers use
 * the full `getAuthUser()` (lib/auth/current-user.ts) or our `users` row.
 *
 * `user_metadata` and `app_metadata` are a snapshot taken when the token was
 * issued: an `auth.updateUser()` shows up here only after the next token
 * refresh (at most the JWT lifetime). Anything that must see a write at once
 * reads the full user instead.
 */
export interface AuthClaimsUser {
  id: string;
  email: string | undefined;
  phone: string | undefined;
  role: string | undefined;
  aal: string | undefined;
  session_id: string | undefined;
  is_anonymous: boolean;
  app_metadata: Record<string, unknown>;
  user_metadata: Record<string, unknown>;
}

type ClaimsClient = { auth: Pick<SupabaseClient["auth"], "getClaims"> };

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/**
 * Verified identity of the request's session, or null when signed out.
 *
 * `getClaims()` first loads the session through `getSession()`, refreshing an
 * expiring one (the new cookies go through the client's `setAll`, as with
 * `getUser()`), then verifies the access token: locally against the cached
 * JWKS when the project signs with an asymmetric key, otherwise with one Auth
 * server call. No session cookie means no network call at all.
 *
 * An error result, a thrown error (e.g. a failed JWKS fetch) or claims without
 * a subject all read as signed out, as a failed `getUser()` did before.
 */
export async function readAuthClaimsUser(supabase: ClaimsClient): Promise<AuthClaimsUser | null> {
  try {
    const { data, error } = await supabase.auth.getClaims();
    if (error || !data?.claims) return null;
    const claims = data.claims as Record<string, unknown>;
    const sub = claims.sub;
    if (typeof sub !== "string" || sub === "") return null;
    return {
      id: sub,
      email: asString(claims.email),
      phone: asString(claims.phone),
      role: asString(claims.role),
      aal: asString(claims.aal),
      session_id: asString(claims.session_id),
      is_anonymous: claims.is_anonymous === true,
      app_metadata: asRecord(claims.app_metadata),
      user_metadata: asRecord(claims.user_metadata),
    };
  } catch {
    return null;
  }
}
