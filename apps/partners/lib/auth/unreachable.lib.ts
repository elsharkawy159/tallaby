export { isOutage, saysNothing } from "@workspace/lib/auth";

/** Next hands an error's own `digest` to the error page, in production too: the page then says what happened. */
export const AUTH_UNREACHABLE = "auth-unreachable";

/** Supabase Auth couldn't be asked, so we don't know whether the session still stands. Never "your session ended". */
export class AuthUnreachable extends Error {
  readonly digest = AUTH_UNREACHABLE;
  constructor() {
    super("Supabase Auth couldn't be asked");
  }
}
