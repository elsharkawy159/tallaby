/** Where a page sends someone it finds signed out. */
export const SESSION_ENDED = "/login?notice=ended";

export const isTeamPage = (path: string) => path === "/team" || path.startsWith("/team/");
/** The pages that need Supabase's session. The public site never asks for it. */
export const usesSession = (path: string) => isTeamPage(path) || path === "/login";

/**
 * A target from a query string, when it is one of the team's pages. Letters,
 * digits, dashes and slashes only, so it can never lead to another site.
 */
export const nextPath = (value: unknown): string => (typeof value === "string" && isTeamPage(value) && value.length <= 200 && /^(\/[a-z0-9-]+)+$/.test(value) ? value : "/team");

/**
 * Where a page view goes instead, or null to show the page. `path` has no language.
 * It knows only whether there is a session; what someone may see is up to the page.
 * The two can disagree when a session ends in between, so the sign-in page is always
 * shown with that notice: no loop.
 */
export function pageRedirect(path: string, signedIn: boolean, query: URLSearchParams): string | null {
  if (isTeamPage(path) && !signedIn) return path === "/team" ? "/login" : `/login?${new URLSearchParams({ next: nextPath(path) })}`;
  return path === "/login" && signedIn && query.get("notice") !== "ended" ? nextPath(query.get("next")) : null;
}
