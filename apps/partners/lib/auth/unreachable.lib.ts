/** Next hands an error's own `digest` to the error page, in production too: the page then says what happened. */
export const AUTH_UNREACHABLE = "auth-unreachable";

/** Supabase Auth couldn't be asked, so we don't know whether the session still stands. Never "your session ended". */
export class AuthUnreachable extends Error {
  readonly digest = AUTH_UNREACHABLE;
  constructor() {
    super("Supabase Auth couldn't be asked");
  }
}

/** Whether Supabase's error says nothing about the session: no answer at all, a server error or a rate limit. */
export function saysNothing(error: { status?: number } | null | undefined): boolean {
  if (!error) return false;
  return !error.status || error.status >= 500 || error.status === 429;
}
