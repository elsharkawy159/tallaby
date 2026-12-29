/** The pages a sign-in link may lead to. */
const PAGES = ["/dashboard", "/dashboard/saved", "/dashboard/jobs", "/dashboard/jobs/new", "/dashboard/proposals", "/welcome", "/welcome?as=work", "/welcome?as=hire", "/reset-password"];

/** A service or a job by its short id, or a profile by its username: where someone was when they had to sign in. */
const PUBLIC_PAGE = /^\/(?:(?:services|jobs)\/[0-9a-f]{10}|freelancers\/[a-z0-9]+(?:-[a-z0-9]+)*)$/;

/** A target from a query string: one of ours, else the fallback. Whole addresses only, so none can leave this site. */
export function nextPath(value: unknown, fallback = "/dashboard"): string {
  return typeof value === "string" && value.length <= 80 && (PAGES.includes(value) || PUBLIC_PAGE.test(value)) ? value : fallback;
}

/** A sign-in page that leads on to `next`. */
export const signInHref = (page: "/login" | "/signup", next: string | null) => (next ? `${page}?${new URLSearchParams({ next })}` : page);
