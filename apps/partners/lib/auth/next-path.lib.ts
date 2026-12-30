/** The pages a sign-in link may lead to. */
const PAGES = ["/overview", "/merchants", "/commissions", "/payouts", "/settings", "/join", "/reset-password"];

/** A target from a query string: one of ours, else the fallback. Whole addresses only, so none can leave this site. */
export const nextPath = (value: unknown, fallback = "/overview"): string => (typeof value === "string" && PAGES.includes(value) ? value : fallback);

export type SignInPage = "/login" | "/signup" | "/forgot-password";

/** A sign-in page that leads on to `next`. `ended` goes along between these pages, so `pageRedirect` keeps showing them. */
export function signInHref(page: SignInPage, next: string | null, ended = false): string {
  const query = new URLSearchParams({ ...(next && { next }), ...(ended && { notice: "ended" }) }).toString();
  return query ? `${page}?${query}` : page;
}
