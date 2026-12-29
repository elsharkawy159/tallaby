import { ChartNoAxesColumn, House, Images, Package, Settings, UserRound, type LucideIcon } from "lucide-react";

export type NavKey = "overview" | "analytics" | "profile" | "services" | "portfolio" | "settings";
export type NavLink = { key: NavKey; href: string; icon: LucideIcon };

const LINKS: Record<NavKey, NavLink> = {
  overview: { key: "overview", href: "/dashboard", icon: House },
  analytics: { key: "analytics", href: "/dashboard/analytics", icon: ChartNoAxesColumn },
  profile: { key: "profile", href: "/dashboard/profile", icon: UserRound },
  services: { key: "services", href: "/dashboard/services", icon: Package },
  portfolio: { key: "portfolio", href: "/dashboard/portfolio", icon: Images },
  settings: { key: "settings", href: "/dashboard/settings", icon: Settings },
};

export const SIDEBAR = [
  { title: "workspace", links: [LINKS.overview, LINKS.analytics, LINKS.profile, LINKS.services, LINKS.portfolio] },
  { title: "account", links: [LINKS.settings] },
] as const;

/** Phones: five places in the bottom bar. Settings sits in the top bar. */
export const BOTTOM_NAV = [LINKS.overview, LINKS.analytics, LINKS.services, LINKS.portfolio, LINKS.profile] as const;

/** A page belongs to a link when it is that page or one under it. The overview is only itself. */
export const isActiveLink = (href: string, pathname: string) => pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
