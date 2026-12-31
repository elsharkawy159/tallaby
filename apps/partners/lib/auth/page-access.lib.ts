import { INVITATION_PAGE } from "./next-path.lib";

/** Pages for people who aren't signed in. Everything else needs a session. */
const SIGNED_OUT_PAGES = ["/", "/login", "/signup", "/forgot-password"];

/** For everybody: an invitation signs its reader in, whoever is signed in here now. */
const OPEN_PAGES = ["/set-password", INVITATION_PAGE];

/** Where a page sends someone it finds signed out. */
export const SESSION_ENDED = "/login?notice=ended";

/**
 * Where a page view goes instead, or null to show the page. `path` has no language.
 *
 * It knows only whether there is a session; what the partner may see is up to the
 * page (`entryFor`). The two can disagree when a session ends in between, so the
 * sign-in pages are always shown with that notice (`SESSION_ENDED`): no loop, and
 * they can still make an account or reset the password. A new password for an invitation is
 * chosen whoever is signed in here now, like the invitation itself.
 */
export function pageRedirect(path: string, signedIn: boolean, query: URLSearchParams = new URLSearchParams()): "/overview" | "/login" | null {
  if (OPEN_PAGES.includes(path)) return null;
  const signedOutPage = SIGNED_OUT_PAGES.includes(path);
  if (!signedIn) return signedOutPage ? null : "/login";
  if (signedOutPage && path !== "/" && query.get("notice") === "ended") return null;
  if (path === "/forgot-password" && query.get("next") === INVITATION_PAGE) return null;
  return signedOutPage ? "/overview" : null;
}
