import type { LucideIcon } from "lucide-react";
import type { StaffPermission } from "@workspace/lib/staff";
import {
  Bell,
  Bot,
  Calculator,
  ClipboardCheck,
  CreditCard,
  FileCheck,
  Gem,
  Globe,
  Headphones,
  KeyRound,
  Languages,
  LoaderCircle,
  ReceiptText,
  SearchCheck,
  Share2,
  ShieldCheck,
  ShoppingBag,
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
  | "contact"
  | "policies"
  | "languages"
  | "staff"
  | "payments"
  | "checkout"
  | "delivery"
  | "protection"
  | "souq"
  | "domain"
  | "seo"
  | "social"
  | "priceRounding"
  | "topLoader"
  | "storeApp"
  | "phoneAlerts"
  | "connectAi"
  | "apiKeys"
  | "trash";

export type StoreSettingsMenuItem = {
  key: StoreSettingsMenuKey;
  /** Appended to `/stores/<id>/settings`: "" is General, "#languages" a section of it. */
  path: string;
  /** An account page outside the settings frame, used instead of `path` (Plan). */
  href?: string;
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

export type StoreSettingsMenuGroup = { key: "store" | "selling" | "online" | "developers" | "other"; items: StoreSettingsMenuItem[] };

/**
 * The store settings menu in five groups (ROADMAP.md F-145c, docs/dashboard-ux-map.md §9.2).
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
      { key: "contact", path: "/contact", icon: Headphones },
      { key: "policies", path: "/policies", icon: FileCheck },
      // A section of General, not a page: the link never shows as the current one.
      { key: "languages", path: "#languages", icon: Languages, staff: "store.settings" },
      // Owner only: who helps run this store and what each person can do (F-09c).
      { key: "staff", path: "/staff", icon: UserCog },
    ],
  },
  {
    key: "selling",
    items: [
      { key: "payments", path: "/payments", icon: CreditCard },
      { key: "checkout", path: "/checkout", icon: ClipboardCheck, staff: "store.settings" },
      { key: "priceRounding", path: "/price-rounding", icon: Calculator, staff: "integrations.manage" },
      { key: "delivery", path: "/delivery", icon: Truck, staff: "store.settings" },
      { key: "protection", path: "/protection", icon: ShieldCheck, staff: "store.settings" },
      // Tallaby Souq: the per-product listing switch (F-118f).
      { key: "souq", path: "/souq", icon: ShoppingBag, staff: "store.settings" },
    ],
  },
  {
    key: "online",
    items: [
      { key: "domain", path: "/domain", icon: Globe },
      { key: "seo", path: "/seo", icon: SearchCheck, staff: "store.settings" },
      { key: "social", path: "/social", icon: Share2, staff: "store.settings" },
      // An app until F-193, like Round prices.
      { key: "topLoader", path: "/top-loader", icon: LoaderCircle, staff: "integrations.manage" },
      { key: "storeApp", path: "/app", icon: Smartphone, staff: "store.settings" },
    ],
  },
  {
    // Owner only: both open the store to other software. Apps until F-192.
    key: "developers",
    items: [
      { key: "connectAi", path: "/connect-ai", icon: Bot },
      { key: "apiKeys", path: "/api-keys", icon: KeyRound },
    ],
  },
  {
    key: "other",
    items: [
      { key: "phoneAlerts", path: "/notifications", icon: Bell, requiresPhoneAlerts: true },
      // Deleted products wait here 30 days (0123, F-35; moved from Products, owner 2026-11-27).
      { key: "trash", path: "/trash", icon: Trash2, staff: "products.manage" },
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

/** The current page's item key: the item whose href is the pathname. A `#section` item (Languages) never matches. */
export function activeStoreSettingsKey(
  items: { key: StoreSettingsMenuKey; href: string }[],
  pathname: string,
): StoreSettingsMenuKey | undefined {
  return items.find((item) => item.href === pathname)?.key;
}

/**
 * Whether a pathname is a Store settings page of this store: the settings frame
 * (`/stores/<id>/settings/**`) or an item that opens elsewhere (Plan).
 * The sidebar then shows its Store settings panel (F-191).
 */
export function isStoreSettingsPath(pathname: string, storeId: string | null): boolean {
  if (!storeId) return false;
  const base = `/stores/${storeId}/settings`;
  if (pathname === base || pathname.startsWith(`${base}/`)) return true;
  return STORE_SETTINGS_MENU.some((group) =>
    group.items.some((item) => item.href !== undefined && item.href.split("#")[0] === pathname),
  );
}
