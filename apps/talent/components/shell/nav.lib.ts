import { Bell, BriefcaseBusiness, ChartNoAxesColumn, FileText, Handshake, Heart, House, Images, MessagesSquare, Package, Settings, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import type { Side } from "@/lib/side.lib";

export type NavKey = "overview" | "analytics" | "profile" | "services" | "portfolio" | "settings" | "saved" | "browseServices" | "browseFreelancers" | "jobs" | "proposals" | "browseJobs" | "messages" | "notifications" | "projects";
export type NavLink = { key: NavKey; href: string; icon: LucideIcon };

const LINKS: Record<NavKey, NavLink> = {
  overview: { key: "overview", href: "/dashboard", icon: House },
  analytics: { key: "analytics", href: "/dashboard/analytics", icon: ChartNoAxesColumn },
  profile: { key: "profile", href: "/dashboard/profile", icon: UserRound },
  services: { key: "services", href: "/dashboard/services", icon: Package },
  portfolio: { key: "portfolio", href: "/dashboard/portfolio", icon: Images },
  settings: { key: "settings", href: "/dashboard/settings", icon: Settings },
  saved: { key: "saved", href: "/dashboard/saved", icon: Heart },
  jobs: { key: "jobs", href: "/dashboard/jobs", icon: BriefcaseBusiness },
  proposals: { key: "proposals", href: "/dashboard/proposals", icon: FileText },
  projects: { key: "projects", href: "/dashboard/projects", icon: Handshake },
  messages: { key: "messages", href: "/dashboard/messages", icon: MessagesSquare },
  notifications: { key: "notifications", href: "/dashboard/notifications", icon: Bell },
  browseJobs: { key: "browseJobs", href: "/jobs", icon: BriefcaseBusiness },
  browseServices: { key: "browseServices", href: "/services", icon: Package },
  browseFreelancers: { key: "browseFreelancers", href: "/freelancers", icon: UsersRound },
};

type Group = { title: "workspace" | "browse" | "account"; links: NavLink[] };

const account: Group = { title: "account", links: [LINKS.settings] };

export const SIDEBAR: Record<Side, Group[]> = {
  work: [{ title: "workspace", links: [LINKS.overview, LINKS.messages, LINKS.notifications, LINKS.analytics, LINKS.proposals, LINKS.projects, LINKS.profile, LINKS.services, LINKS.portfolio] }, { title: "browse", links: [LINKS.browseJobs] }, account],
  hire: [{ title: "workspace", links: [LINKS.overview, LINKS.messages, LINKS.notifications, LINKS.jobs, LINKS.projects, LINKS.saved] }, { title: "browse", links: [LINKS.browseServices, LINKS.browseFreelancers] }, account],
};

/** Phones: what sits in the top bar. */
export const TOP_NAV: NavLink[] = [LINKS.messages, LINKS.notifications, LINKS.settings];

/** Phones: up to five places in the bottom bar. Messages and Settings sit in the top bar, and the numbers and the projects open from the overview. */
export const BOTTOM_NAV: Record<Side, NavLink[]> = {
  work: [LINKS.overview, LINKS.proposals, LINKS.services, LINKS.portfolio, LINKS.profile],
  hire: [LINKS.overview, LINKS.jobs, LINKS.saved, LINKS.browseServices, LINKS.browseFreelancers],
};

/** A page belongs to a link when it is that page or one under it. The overview is only itself. */
export const isActiveLink = (href: string, pathname: string) => pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
