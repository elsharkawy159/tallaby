import { nextPath, signInHref } from "./next-path.lib";

/** Pages for people who aren't signed in. Everything else needs a session. */
const SIGNED_OUT_PAGES = ["/", "/login", "/signup", "/forgot-password"];

/** The landing page: shown to everyone, never redirected. */
const PUBLIC_PAGES = ["/start"];

/** Where a page sends someone it finds signed out. */
export const SESSION_ENDED = "/login?notice=ended";

/**
 * Where a page view goes instead, or null to show the page. `path` has no
 * language. It knows only whether there is a session; a page and the proxy can
 * disagree when one ends in between, so the sign-in pages always show with that
 * notice and there is no loop.
 */
export function pageRedirect(path: string, signedIn: boolean, query: URLSearchParams): string | null {
  if (PUBLIC_PAGES.includes(path)) return null;
  const signedOutPage = SIGNED_OUT_PAGES.includes(path);
  if (signedIn) {
    if (!signedOutPage || (path !== "/" && query.get("notice") === "ended")) return null;
    return nextPath(query.get("next"));
  }
  if (signedOutPage) return null;
  // From the first page, with their store's link: most of them are new here.
  const next = nextPath(query.size ? `${path}?${query}` : path);
  return signInHref(path === "/start/new" && query.has("site") ? "/signup" : "/login", next === "/start/new" || next === "/reset-password" ? null : next);
}
