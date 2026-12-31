import {
  findActiveHref,
  isActiveHref,
  isGroupActive,
  resolveSidebar,
  SIDEBAR_CONFIG,
  type NavFeature,
  type ResolvedEntry,
  type ResolvedGroup,
  type ResolvedLink,
} from "../dashboard/sidebar.config";

/** The bottom nav's links, named by their sidebar entries (labels are `nav.<key>` except Home). */
export type BottomNavKey = "dashboard" | "products" | "ordersGroup";

export type BottomNavLink = { key: BottomNavKey; href: string };

/** Home · Orders · Products, then Mate/Search and More (owner, 2026-12-13, F-145). */
const KEYS: BottomNavKey[] = ["dashboard", "ordersGroup", "products"];

/**
 * The sidebar for a store, resolved exactly as Sidebar.tsx does. Features only
 * decide whether a group is listed, so every one is on here: a page of a hidden
 * group then still belongs to that group, not to Products or Orders.
 */
export function bottomNavEntries(storeId: string | null): ResolvedEntry[] {
  return resolveSidebar(SIDEBAR_CONFIG, { storeId, features: { storeBuilder: true, selfDelivery: true, talent: true } });
}

/** Home, Orders and Products with the sidebar's own hrefs (Products is store-scoped, /products with no store). */
export function bottomNavLinks(entries: ResolvedEntry[]): BottomNavLink[] {
  return KEYS.flatMap((key) => {
    const entry = entries.find((e) => e.kind !== "divider" && e.key === key);
    if (!entry || entry.kind === "divider" || !entry.href) return [];
    return [{ key, href: entry.href }];
  });
}

/** A tab of the bar: one of the links, or More (every other section). */
export type BottomNavTab = BottomNavKey | "more";

/**
 * Which tab is the current page. The sidebar's match wins: a page of Orders or
 * Products (delivery tracking is in Orders) lights that tab, and a page of any
 * other sidebar section (reviews are in Customers) lights More. A page the
 * sidebar doesn't list (an order, bulk edit) falls back to the section it sits
 * under. Home only matches "/".
 */
export function activeBottomNavKey(entries: ResolvedEntry[], links: BottomNavLink[], pathname: string): BottomNavTab | null {
  const activeHref = findActiveHref(entries, pathname);
  if (activeHref) {
    if (activeHref === "/") return pathname === "/" ? "dashboard" : null;
    for (const entry of entries) {
      if (entry.kind === "group" && (entry.key === "products" || entry.key === "ordersGroup") && isGroupActive(entry, activeHref)) {
        return entry.key;
      }
    }
    return "more";
  }
  return links.find((link) => link.key !== "dashboard" && isActiveHref(pathname, link.href))?.key ?? null;
}

export type MoreSheetEntries = {
  /** Customers, Marketing, Insights, Online store, Apps, Store settings: the sections without a tab. */
  sections: (ResolvedGroup | ResolvedLink)[];
  /** The account block: Wallet, Plan & usage, Affiliate program, Help, Suggest a feature. */
  account: ResolvedLink[];
};

/**
 * What the More sheet lists, from the sidebar resolved with the seller's real
 * features (so it never shows a page the sidebar hides): every section that
 * has no tab, then the account block (the links after the account divider).
 */
export function moreSheetEntries(
  storeId: string | null,
  features: Partial<Record<NavFeature, boolean>>,
  reportsLocked = false,
): MoreSheetEntries {
  const entries = resolveSidebar(SIDEBAR_CONFIG, { storeId, features, lockedFeatures: reportsLocked ? ["advancedReports"] : [] });
  const divider = entries.findIndex((e) => e.kind === "divider" && e.label === "sectionAccount");
  const storeBlock = divider === -1 ? entries : entries.slice(0, divider);
  const accountBlock = divider === -1 ? [] : entries.slice(divider + 1);
  const tabs = new Set<string>(KEYS);
  return {
    sections: storeBlock.filter((e): e is ResolvedGroup | ResolvedLink => e.kind !== "divider" && !tabs.has(e.key)),
    account: accountBlock.filter((e): e is ResolvedLink => e.kind === "link"),
  };
}

/** The bar's fourth button: Tallaby Mate while it is on for this seller (owner, 2026-12-09), else Search. */
export type BottomNavAction = "mate" | "search";

export function bottomNavAction(mateEnabled: boolean): BottomNavAction {
  return mateEnabled ? "mate" : "search";
}

/**
 * Pages with their own fixed bar at the bottom of a phone screen, where the nav
 * would cover it: the product add and edit forms (publish bar, bulk link import).
 * Floating save and bulk bars are handled in CSS
 * (`[data-save-bar][data-open]`, app/globals.css).
 */
const HIDDEN_ROUTES: RegExp[] = [
  /^\/stores\/[^/]+\/products\/add(\/|$)/,
  /^\/stores\/[^/]+\/products\/[^/]+\/edit(\/|$)/,
  /^\/products\/add(\/|$)/,
];

export function bottomNavHiddenOn(pathname: string): boolean {
  return HIDDEN_ROUTES.some((route) => route.test(pathname));
}
