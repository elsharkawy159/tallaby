/** The pages a sign-in link may lead to. */
const PAGES = ["/overview", "/merchants", "/commissions", "/payouts", "/settings", "/join", "/reset-password"];

/** A target from a query string: one of ours, else the fallback. Whole addresses only, so none can leave this site. */
export const nextPath = (value: unknown, fallback = "/overview"): string => (typeof value === "string" && PAGES.includes(value) ? value : fallback);

/** A sign-in page that leads on to `next`. */
export const signInHref = (page: "/login" | "/signup", next: string | null) => (next ? `${page}?${new URLSearchParams({ next })}` : page);
