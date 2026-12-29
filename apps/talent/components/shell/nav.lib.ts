import { ChartNoAxesColumn, Heart, House, Images, Package, Settings, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import type { Side } from "@/lib/side.lib";

export type NavKey = "overview" | "analytics" | "profile" | "services" | "portfolio" | "settings" | "saved" | "browseServices" | "browseFreelancers";
export type NavLink = { key: NavKey; href: string; icon: LucideIcon };

const LINKS: Record<NavKey, NavLink> = {
  overview: { key: "overview", href: "/dashboard", icon: House },
  analytics: { key: "analytics", href: "/dashboard/analytics", icon: ChartNoAxesColumn },
  profile: { key: "profile", href: "/dashboard/profile", icon: UserRound },
  services: { key: "services", href: "/dashboard/services", icon: Package },
  portfolio: { key: "portfolio", href: "/dashboard/portfolio", icon: Images },
  settings: { key: "settings", href: "/dashboard/settings", icon: Settings },
  saved: { key: "saved", href: "/dashboard/saved", icon: Heart },
  browseServices: { key: "browseServices", href: "/services", icon: Package },
  browseFreelancers: { key: "browseFreelancers", href: "/freelancers", icon: UsersRound },
};

type Group = { title: "workspace" | "browse" | "account"; links: NavLink[] };

const account: Group = { title: "account", links: [LINKS.settings] };

export const SIDEBAR: Record<Side, Group[]> = {
  work: [{ title: "workspace", links: [LINKS.overview, LINKS.analytics, LINKS.profile, LINKS.services, LINKS.portfolio] }, account],
  hire: [{ title: "workspace", links: [LINKS.overview, LINKS.saved] }, { title: "browse", links: [LINKS.browseServices, LINKS.browseFreelancers] }, account],
};

/** Phones: up to five places in the bottom bar. Settings sits in the top bar. */
export const BOTTOM_NAV: Record<Side, NavLink[]> = {
  work: [LINKS.overview, LINKS.analytics, LINKS.services, LINKS.portfolio, LINKS.profile],
  hire: [LINKS.overview, LINKS.saved, LINKS.browseServices, LINKS.browseFreelancers],
};

/** A page belongs to a link when it is that page or one under it. The overview is only itself. */
export const isActiveLink = (href: string, pathname: string) => pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
