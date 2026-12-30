import { CalendarDays, ClipboardList, Columns3, House, Settings, UsersRound, type LucideIcon } from "lucide-react";
import { mayManageDepartments, mayManageTeam, mayOpenJobs, type Access } from "@workspace/lib/careers";

export type NavKey = "overview" | "jobs" | "applications" | "board" | "interviews" | "settings";
type Item = { key: NavKey; href: string; icon: LucideIcon; shown: (access: Access) => boolean };

const NAV: Item[] = [
  { key: "overview", href: "/team", icon: House, shown: () => true },
  { key: "jobs", href: "/team/jobs", icon: ClipboardList, shown: mayOpenJobs },
  { key: "applications", href: "/team/applications", icon: UsersRound, shown: ({ roles }) => roles.some((role) => role !== "admin") },
  { key: "board", href: "/team/board", icon: Columns3, shown: ({ roles }) => roles.some((role) => role !== "admin") },
  { key: "interviews", href: "/team/interviews", icon: CalendarDays, shown: ({ roles }) => roles.some((role) => role !== "admin") },
  { key: "settings", href: "/team/settings", icon: Settings, shown: (access) => mayManageTeam(access) || mayManageDepartments(access) },
];

/** The links this person has a use for. Each page checks for itself: hiding a link protects nothing. */
export const navFor = (access: Access): NavKey[] => NAV.filter(({ shown }) => shown(access)).map(({ key }) => key);

export const navItems = (keys: readonly NavKey[]) => NAV.filter(({ key }) => keys.includes(key));

/** A page belongs to a link when it is that page or one under it. The first page has every other one under it. */
export const isActiveLink = (href: string, pathname: string) => pathname === href || (href !== "/team" && pathname.startsWith(`${href}/`));
