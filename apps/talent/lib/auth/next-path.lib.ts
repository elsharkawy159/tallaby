/** The only places a sign-in link may lead to. */
const NEXT_PATHS = ["/dashboard", "/welcome", "/reset-password"] as const;
export type NextPath = (typeof NEXT_PATHS)[number];

/** A target from a query string: one of ours, else the overview. A fixed list, so no address can leave this site. */
export const nextPath = (value: string | null | undefined): NextPath => NEXT_PATHS.find((path) => path === value) ?? "/dashboard";
