import type { LucideIcon } from "lucide-react";
import type { StaffPermission } from "@workspace/lib/staff";
import {
  Bell,
  ClipboardCheck,
  CodeXml,
  CreditCard,
  Gem,
  ReceiptText,
  SearchCheck,
  ShieldCheck,
  Smartphone,
  Store,
  Trash2,
  Truck,
  UserCog,
} from "lucide-react";

/** Keys under the `storeSettingsMenu` message namespace (an item's label). */
export type StoreSettingsMenuKey =
  | "general"
  | "plan"
  | "billing"
  | "staff"
  | "payments"
  | "checkout"
  | "delivery"
  | "protection"
  | "seo"
  | "storeApp"
  | "developers"
  | "phoneAlerts"
  | "trash";

export type StoreSettingsMenuItem = {
  key: StoreSettingsMenuKey;
  /** Appended to `/stores/<id>/settings`: "" is General, "#languages" a section of it. */
  path: string;
  /** An account page outside the settings frame, used instead of `path` (Plan). */
  href?: string;
  /** The page's other tabs that have a URL of their own: the item stays the current one there. */
  tabs?: readonly string[];
  icon: LucideIcon;
  /** Listed only while phone alerts are set up (VAPID keys set). */
  requiresPhoneAlerts?: boolean;
  /**
   * Shown in a store shared with the user (F-09c/d) only to a staff member
   * whose role has this permission. Unset: owner only (account pages, money,
   * domains, staff). Set it only once the page checks the same permission.
   * Presentation only: each page is the guard.
   */
  staff?: StaffPermission;
};

export type StoreSettingsMenuGroup = { key: "store" | "selling" | "online" | "other"; items: StoreSettingsMenuItem[] };

/**
 * The store settings menu in four short groups (ROADMAP.md F-145c, F-191; owner, 2026-12-30). Contact,
 * social links, languages and policies are sections of General; Domain is in the main menu, Round prices
 * in Apps and the top loader in Brand & style.
 * One list for the sidebar's settings panel (settings-panel.client.tsx) and the command
 * palette (command-palette-pages.lib.ts), so a new settings page shows up in both.
 */
export const STORE_SETTINGS_MENU: StoreSettingsMenuGroup[] = [
  {
    key: "store",
    items: [
      { key: "general", path: "", icon: Store, staff: "store.settings" },
      // The account's plan page: its URL stays /settings/plan. Owner only.
      { key: "plan", path: "", href: "/settings/plan", icon: Gem },
      // Its invoices and renewal, an account page too (F-195).
      { key: "billing", path: "", href: "/settings/billing", icon: ReceiptText },
      // Owner only: who helps run this store and what each person can do (F-09c).
      { key: "staff", path: "/staff", icon: UserCog },
    ],
  },
  {
    key: "selling",
    items: [
      { key: "payments", path: "/payments", icon: CreditCard },
      { key: "checkout", path: "/checkout", icon: ClipboardCheck, staff: "store.settings" },
      { key: "delivery", path: "/delivery", icon: Truck, staff: "store.settings" },
      { key: "protection", path: "/protection", icon: ShieldCheck, staff: "store.settings" },
    ],
  },
  {
    key: "online",
    items: [
      { key: "seo", path: "/seo", icon: SearchCheck, staff: "store.settings" },
      { key: "storeApp", path: "/app", icon: Smartphone, staff: "store.settings" },
    ],
  },
  {
    key: "other",
    items: [
      // Connect AI, and API keys & webhooks, as tabs (developers-tabs.client.tsx). Owner only: both open the store to other software.
      { key: "developers", path: "/connect-ai", tabs: ["/api-keys"], icon: CodeXml },
      { key: "phoneAlerts", path: "/notifications", icon: Bell, requiresPhoneAlerts: true },
      // Deleted products wait here 30 days (0123, F-35; moved from Products, owner 2026-11-27).
      { key: "trash", path: "/trash", icon: Trash2, staff: "products.delete" },
    ],
  },
];

/**
 * The menu for one store: hrefs filled, Phone alerts only when they are set up. Empty groups are dropped.
 * `staff`: the role's permissions in a store shared with the user (F-09d): only items tagged with a
 * granted permission show, so every owner-only item is hidden. Presentation only.
 */
export function storeSettingsMenu(
  storeId: string,
  { phoneAlerts, staff = null }: { phoneAlerts: boolean; staff?: { permissions: readonly StaffPermission[] } | null },
): { key: StoreSettingsMenuGroup["key"]; items: (StoreSettingsMenuItem & { href: string })[] }[] {
  const base = `/stores/${storeId}/settings`;
  return STORE_SETTINGS_MENU.map((group) => ({
    key: group.key,
    items: group.items
      .filter((item) => !item.requiresPhoneAlerts || phoneAlerts)
      .filter((item) => !staff || (item.staff !== undefined && staff.permissions.includes(item.staff)))
      .map((item) => ({ ...item, href: item.href ?? `${base}${item.path}` })),
  })).filter((group) => group.items.length > 0);
}

/** The current page's item key: the item whose href, or one of its tabs, is the pathname. */
export function activeStoreSettingsKey(
  items: { key: StoreSettingsMenuKey; path: string; href: string; tabs?: readonly string[] }[],
  pathname: string,
): StoreSettingsMenuKey | undefined {
  return items.find(
    (item) => item.href === pathname || item.tabs?.some((tab) => item.href.slice(0, item.href.length - item.path.length) + tab === pathname),
  )?.key;
}

/**
 * Whether a pathname is a Store settings page of this store: the settings frame
 * (`/stores/<id>/settings/**`) or an item that opens elsewhere (Plan).
 * The sidebar then shows its Store settings panel (F-191). Not Domain: its link is in the main menu.
 */
export function isStoreSettingsPath(pathname: string, storeId: string | null): boolean {
  if (!storeId) return false;
  const base = `/stores/${storeId}/settings`;
  if (pathname === `${base}/domain`) return false;
  if (pathname === base || pathname.startsWith(`${base}/`)) return true;
  return STORE_SETTINGS_MENU.some((group) =>
    group.items.some((item) => item.href !== undefined && item.href.split("#")[0] === pathname),
  );
}
