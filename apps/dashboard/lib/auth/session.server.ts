import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/supabase/server";
import { type SessionUser, sessionUserFromClaims } from "./session.lib";

export type { SessionUser } from "./session.lib";

/** Like `auth.getUser()`'s result: an error whenever there is no user ("Auth session missing!" with no session). */
export type AuthResult =
  | { data: { user: SessionUser }; error: null }
  | { data: { user: null }; error: { message: string } };

const SESSION_MISSING = { message: "Auth session missing!" };

/**
 * The request's identity, once per request (React cache()). `auth.getClaims()`
 * refreshes an expiring session (through getSession) and verifies the access
 * token locally against the cached JWKS when the project signs with asymmetric
 * keys, so no Auth call; with the legacy symmetric secret it makes the one
 * `/auth/v1/user` call itself (docs/plans/auth-calls-reduction.md step 2).
 * Identity only: who may do what stays in require-seller.server.ts and
 * seller-access.ts. An auth error, a thrown error or a token without `sub`
 * reads as signed out, like a failed `getUser()` before.
 */
export const getAuthResult = cache(async (): Promise<AuthResult> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    if (error) return { data: { user: null }, error: { message: error.message } };
    const user = sessionUserFromClaims(data?.claims);
    return user ? { data: { user }, error: null } : { data: { user: null }, error: SESSION_MISSING };
  } catch (error) {
    return {
      data: { user: null },
      error: { message: error instanceof Error ? error.message : "Auth check failed" },
    };
  }
});

/** The signed-in user (from the token's claims), or null. Auth errors read as "not signed in". */
export async function getSessionUser(): Promise<SessionUser | null> {
  const { data } = await getAuthResult();
  return data.user;
}

/**
 * The full, revocation-safe check: `auth.getUser()` asks the Auth server, so a
 * signed-out-everywhere or deleted user is refused at once, and the result has
 * every user field (`email_confirmed_at`, `identities`, …). One Auth call per
 * request (React cache()). Use it for money, account and consent actions, and
 * where a field claims don't carry is needed; everything else reads
 * `getSessionUser()`.
 */
export const getVerifiedAuthResult = cache(async () => {
  const supabase = await createClient();
  return supabase.auth.getUser();
});

/** The verified signed-in user, or null. Auth errors read as "not signed in". */
export async function getVerifiedSessionUser(): Promise<User | null> {
  const { data } = await getVerifiedAuthResult();
  return data.user ?? null;
}
