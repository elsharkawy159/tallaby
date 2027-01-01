import { Banknote, Contact, HandHelping, House, Mail, Percent, Settings, Store, type LucideIcon } from "lucide-react";

export type NavKey = "overview" | "merchants" | "commissions" | "payouts" | "settings";
export type NavItem<Key extends string = string> = { key: Key; href: string; icon: LucideIcon; /** Its address is the start of the others'. */ exact?: boolean };

/** The five pages, in the sidebar and in the phone's bottom bar. */
export const NAV: NavItem<NavKey>[] = [
  { key: "overview", href: "/overview", icon: House },
  { key: "merchants", href: "/merchants", icon: Store },
  { key: "commissions", href: "/commissions", icon: Percent },
  { key: "payouts", href: "/payouts", icon: Banknote },
  { key: "settings", href: "/settings", icon: Settings },
];

/** The same for employees. */
export const TEAM_NAV: NavItem<"home" | "leads" | "invites" | "requests" | "settings">[] = [
  { key: "home", href: "/team", icon: House, exact: true },
  { key: "leads", href: "/team/leads", icon: Contact },
  { key: "invites", href: "/team/invites", icon: Mail },
  { key: "requests", href: "/team/requests", icon: HandHelping },
  { key: "settings", href: "/team/settings", icon: Settings },
];

/** A page belongs to a link when it is that page or one under it. */
export const isActiveLink = (href: string, pathname: string, exact = false) => pathname === href || (!exact && pathname.startsWith(`${href}/`));
