import { Banknote, House, Percent, Settings, Store, type LucideIcon } from "lucide-react";

export type NavKey = "overview" | "merchants" | "commissions" | "payouts" | "settings";

/** The five pages, in the sidebar and in the phone's bottom bar. */
export const NAV: { key: NavKey; href: string; icon: LucideIcon }[] = [
  { key: "overview", href: "/overview", icon: House },
  { key: "merchants", href: "/merchants", icon: Store },
  { key: "commissions", href: "/commissions", icon: Percent },
  { key: "payouts", href: "/payouts", icon: Banknote },
  { key: "settings", href: "/settings", icon: Settings },
];

/** A page belongs to a link when it is that page or one under it. */
export const isActiveLink = (href: string, pathname: string) => pathname === href || pathname.startsWith(`${href}/`);
