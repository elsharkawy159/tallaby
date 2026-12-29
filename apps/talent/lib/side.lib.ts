/** The two sides of one account (ROADMAP.md F-189c): offering services, or hiring. */
export type Side = "work" | "hire";
export type Sides = { work: boolean; hire: boolean };

/** Which side the person picked last. It only chooses what is shown: every page checks the profile itself. */
export const SIDE_COOKIE = "talent-side";

export const readSide = (value: unknown): Side | null => (value === "work" || value === "hire" ? value : null);

/** The side to show, or null for an account that has neither yet. */
export function pickSide(sides: Sides, picked: Side | null): Side | null {
  if (picked && sides[picked]) return picked;
  return sides.work ? "work" : sides.hire ? "hire" : null;
}

const WORK_PAGES = ["/dashboard/analytics", "/dashboard/profile", "/dashboard/services", "/dashboard/portfolio", "/dashboard/proposals"];
const HIRE_PAGES = ["/dashboard/jobs", "/dashboard/saved"];

/** A page that belongs to one side shows that side's menu, whatever was picked last. */
export function sideOfPage(pathname: string, sides: Sides, picked: Side): Side {
  const isIn = (pages: string[]) => pages.some((page) => pathname === page || pathname.startsWith(`${page}/`));
  if (sides.work && isIn(WORK_PAGES)) return "work";
  if (sides.hire && isIn(HIRE_PAGES)) return "hire";
  return picked;
}
