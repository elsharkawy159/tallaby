import { docsOrigin } from "@workspace/lib/storefront/platform-hosts";
import { can, type SalesCapability, type SalesRole } from "@workspace/lib/sales";
import { Banknote, ChartColumn, Contact, HandHelping, House, Mail, Percent, Settings, Store, UsersRound, type LucideIcon } from "lucide-react";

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

type TeamNavKey = "people" | "home" | "leads" | "merchants" | "performance" | "invites" | "requests" | "settings";

/** The same for employees, each with what its page asks for. */
const TEAM_NAV: (NavItem<TeamNavKey> & { needs?: SalesCapability })[] = [
  { key: "people", href: "/team/people", icon: UsersRound, needs: "team.performance" },
  { key: "home", href: "/team", icon: House, exact: true },
  { key: "leads", href: "/team/leads", icon: Contact, needs: "leads.own" },
  { key: "merchants", href: "/team/merchants", icon: Store, needs: "merchants.own" },
  { key: "performance", href: "/team/performance", icon: ChartColumn, needs: "targets.own" },
  { key: "invites", href: "/team/invites", icon: Mail, needs: "invites.send" },
  { key: "requests", href: "/team/requests", icon: HandHelping, needs: "merchants.own" },
  { key: "settings", href: "/team/settings", icon: Settings },
];
export const teamNav = (role: SalesRole): NavItem<TeamNavKey>[] => TEAM_NAV.filter(({ needs }) => !needs || can(role, needs));

/** Tallaby's public guides, in the reader's language: English has no prefix on docs.tallaby.com. */
export const guideUrl = (locale: string) => `${docsOrigin()}${locale === "ar" ? "/ar" : ""}`;

const PLACES = 5;
/** The bottom of a phone has room for five. With more pages than that, the last place opens the others. */
export const bottomMenu = <Item extends NavItem>(items: Item[]): { places: Item[]; more: Item[] } =>
  items.length <= PLACES ? { places: items, more: [] } : { places: items.slice(0, PLACES - 1), more: items.slice(PLACES - 1) };

/** A page belongs to a link when it is that page or one under it. */
export const isActiveLink = (href: string, pathname: string, exact = false) => pathname === href || (!exact && pathname.startsWith(`${href}/`));
