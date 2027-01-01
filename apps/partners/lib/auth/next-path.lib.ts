import type { TeamMember } from "@workspace/lib/sales/server";

/** The pages a sign-in link may lead to. */
const PAGES = ["/overview", "/merchants", "/commissions", "/payouts", "/settings", "/join", "/reset-password"];
/** Employees' pages (F-202d). The sign-in page never names them by itself: see `askedPage`. */
const TEAM_PAGES = ["/team", "/team/people", "/team/people/export", "/team/leads", "/team/leads/assign", "/team/merchants", "/team/performance", "/team/performance/export", "/team/invites", "/team/requests", "/team/settings"];

/** Where an employee who has an account opens their invitation. */
export const INVITATION_PAGE = "/invitation";

/** A new password for somebody who came from their invitation: afterwards they hear to open it again. */
export const RESET_FROM_INVITATION = `/reset-password?${new URLSearchParams({ next: INVITATION_PAGE })}`;

/** A target from a query string: one of ours, else the fallback. Whole addresses only, so none can leave this site. */
export const nextPath = (value: unknown, fallback = "/overview"): string => (typeof value === "string" && [...PAGES, ...TEAM_PAGES, INVITATION_PAGE, RESET_FROM_INVITATION].includes(value) ? value : fallback);

/** The page to come back to for somebody who must sign in first. A team page counts as an unknown address, so nobody learns that it exists. */
export const askedPage = (path: string): string | null => (PAGES.includes(path) ? path : null);

/** Remembers on which side somebody with both was last. It gives access to nothing. */
export const SIDE_COOKIE = "partners_side";

/** Where signing in leads. The overview leaves by itself for whoever isn't a partner. */
export function landingPage(next: unknown, side: string | undefined, member: Pick<TeamMember, "status"> | null): string {
  const page = nextPath(next);
  if (page === INVITATION_PAGE) return member ? "/team" : page;
  return page === "/overview" && side === "team" && member?.status === "active" ? "/team" : page;
}

export type SignInPage = "/login" | "/signup" | "/forgot-password";

/** A sign-in page that leads on to `next`. `ended` goes along between these pages, so `pageRedirect` keeps showing them. */
export function signInHref(page: SignInPage, next: string | null, ended = false): string {
  const query = new URLSearchParams({ ...(next && { next }), ...(ended && { notice: "ended" }) }).toString();
  return query ? `${page}?${query}` : page;
}
