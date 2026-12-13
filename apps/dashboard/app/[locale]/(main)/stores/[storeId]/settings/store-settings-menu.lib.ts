import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Bell,
  ClipboardCheck,
  CreditCard,
  FileCheck,
  Globe,
  Headphones,
  Languages,
  SearchCheck,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Trash2,
  Truck,
} from "lucide-react";

/** Keys under the `storeSettingsMenu` message namespace (an item's label). */
export type StoreSettingsMenuKey =
  | "general"
  | "contact"
  | "policies"
  | "languages"
  | "payments"
  | "checkout"
  | "delivery"
  | "protection"
  | "souq"
  | "domain"
  | "seo"
  | "social"
  | "tracking"
  | "storeApp"
  | "phoneAlerts"
  | "trash";

export type StoreSettingsMenuItem = {
  key: StoreSettingsMenuKey;
  /** Appended to `/stores/<id>/settings`: "" is General, "#languages" a section of it. */
  path: string;
  icon: LucideIcon;
  /** Listed only while phone alerts are set up (VAPID keys set). */
  requiresPhoneAlerts?: boolean;
};

export type StoreSettingsMenuGroup = { key: "store" | "selling" | "online" | "other"; items: StoreSettingsMenuItem[] };

/**
 * The store settings menu in four groups (ROADMAP.md F-145c, docs/dashboard-ux-map.md §9.2).
 * One list for the settings frame's menu (store-settings-tabs.client.tsx) and the command
 * palette (command-palette-pages.lib.ts), so a new settings page shows up in both.
 */
export const STORE_SETTINGS_MENU: StoreSettingsMenuGroup[] = [
  {
    key: "store",
    items: [
      { key: "general", path: "", icon: Store },
      { key: "contact", path: "/contact", icon: Headphones },
      { key: "policies", path: "/policies", icon: FileCheck },
      // A section of General, not a page: the link never shows as the current one.
      { key: "languages", path: "#languages", icon: Languages },
    ],
  },
  {
    key: "selling",
    items: [
      { key: "payments", path: "/payments", icon: CreditCard },
      { key: "checkout", path: "/checkout", icon: ClipboardCheck },
      { key: "delivery", path: "/delivery", icon: Truck },
      { key: "protection", path: "/protection", icon: ShieldCheck },
      // Tallaby Souq: the per-product listing switch (F-118f).
      { key: "souq", path: "/souq", icon: ShoppingBag },
    ],
  },
  {
    key: "online",
    items: [
      { key: "domain", path: "/domain", icon: Globe },
      { key: "seo", path: "/seo", icon: SearchCheck },
      { key: "social", path: "/social", icon: Share2 },
      { key: "tracking", path: "/tracking", icon: Activity },
      { key: "storeApp", path: "/app", icon: Smartphone },
    ],
  },
  {
    key: "other",
    items: [
      { key: "phoneAlerts", path: "/notifications", icon: Bell, requiresPhoneAlerts: true },
      // Deleted products wait here 30 days (0123, F-35; moved from Products, owner 2026-11-27).
      { key: "trash", path: "/trash", icon: Trash2 },
    ],
  },
];

/** The menu for one store: hrefs filled, Phone alerts only when they are set up. Empty groups are dropped. */
export function storeSettingsMenu(
  storeId: string,
  { phoneAlerts }: { phoneAlerts: boolean },
): { key: StoreSettingsMenuGroup["key"]; items: (StoreSettingsMenuItem & { href: string })[] }[] {
  const base = `/stores/${storeId}/settings`;
  return STORE_SETTINGS_MENU.map((group) => ({
    key: group.key,
    items: group.items
      .filter((item) => !item.requiresPhoneAlerts || phoneAlerts)
      .map((item) => ({ ...item, href: `${base}${item.path}` })),
  })).filter((group) => group.items.length > 0);
}
