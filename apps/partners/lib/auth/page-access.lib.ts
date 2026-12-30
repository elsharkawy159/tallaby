/** Pages for people who aren't signed in. Everything else needs a session. */
const SIGNED_OUT_PAGES = ["/", "/login", "/signup", "/forgot-password"];

/** Where a page sends someone it finds signed out. */
export const SESSION_ENDED = "/login?notice=ended";

/**
 * Where a page view goes instead, or null to show the page. `path` has no language.
 *
 * It knows only whether there is a session; what the partner may see is up to the
 * page (`entryFor`). The two can disagree when a session ends in between, so the
 * sign-in page a page sends to (`SESSION_ENDED`) is always shown: no loop.
 */
export function pageRedirect(path: string, signedIn: boolean, notice: string | null = null): "/overview" | "/login" | null {
  const signedOutPage = SIGNED_OUT_PAGES.includes(path);
  if (!signedIn) return signedOutPage ? null : "/login";
  if (path === "/login" && notice === "ended") return null;
  return signedOutPage ? "/overview" : null;
}
