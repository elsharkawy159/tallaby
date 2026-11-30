import type { JwtPayload, UserAppMetadata, UserMetadata } from "@supabase/supabase-js";

/**
 * The request's signed-in user, read from the session's access token claims
 * (docs/plans/auth-calls-reduction.md step 2). Only the fields a token carries:
 * no `identities`, `created_at`, `last_sign_in_at`, `email_confirmed_at`,
 * `confirmed_at` or `factors`. Code that needs one of those, or must refuse a
 * revoked session at once, reads `getVerifiedSessionUser()` instead.
 */
export type SessionUser = {
  id: string;
  email: string | undefined;
  phone: string | undefined;
  user_metadata: UserMetadata;
  app_metadata: UserAppMetadata;
  is_anonymous: boolean;
};

/** Claims → SessionUser; null when there is no usable subject (reads as signed out). */
export function sessionUserFromClaims(claims: JwtPayload | null | undefined): SessionUser | null {
  if (!claims) return null;
  const { sub } = claims;
  if (typeof sub !== "string" || sub.trim() === "") return null;
  return {
    id: sub,
    email: typeof claims.email === "string" ? claims.email : undefined,
    phone: typeof claims.phone === "string" ? claims.phone : undefined,
    user_metadata: claims.user_metadata ?? {},
    app_metadata: claims.app_metadata ?? {},
    is_anonymous: claims.is_anonymous === true,
  };
}
