import { isAuthError } from "@supabase/supabase-js";

/** Next hands an error's own `digest` to the error page, in production too: the page then says what happened. */
export const AUTH_UNREACHABLE = "auth-unreachable";

/** Supabase Auth couldn't be asked, so we don't know whether the session still stands. Never "your session ended". */
export class AuthUnreachable extends Error {
  readonly digest = AUTH_UNREACHABLE;
  constructor() {
    super("Supabase Auth couldn't be asked");
  }
}

const NETWORK_CODES = /^(E(CONN|HOST|NET|PIPE|AI_|NOTFOUND|TIMEDOUT)|UND_ERR_)/;

/**
 * Whether what the Supabase client threw means it couldn't ask. It wraps every failed request in its own error, so
 * anything else is about the cookie itself: damaged, it throws a plain error, and that session is over.
 */
export function isOutage(thrown: unknown): boolean {
  if (isAuthError(thrown)) return saysNothing(thrown);
  if (!(thrown instanceof Error)) return false;
  const { code } = (thrown.cause ?? thrown) as { code?: unknown };
  return thrown.message === "fetch failed" || thrown.name === "AbortError" || thrown.name === "TimeoutError" || (typeof code === "string" && NETWORK_CODES.test(code));
}

/** Whether Supabase's error says nothing about the session: no answer at all, a server error or a rate limit. */
export function saysNothing(error: { status?: number } | null | undefined): boolean {
  if (!error) return false;
  return !error.status || error.status >= 500 || error.status === 429;
}
