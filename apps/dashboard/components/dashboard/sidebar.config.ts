import type { LucideIcon } from "lucide-react";
import {
  Activity,
  AppWindow,
  // ChartLine, // Store views hidden from the sidebar (F-65c)
  CircleUserRound,
  Globe,
  HandCoins,
  LayoutDashboard,
  Lightbulb,
  Megaphone,
  Newspaper,
  Package,
  Settings,
  ShoppingBag,
  Truck,
  Wallet,
} from "lucide-react";
import { TALLABY_SERVICES_ENABLED } from "@workspace/lib/fulfillment";
import type { NavKey } from "../layout/dashboard-routes.lib";
import type { SidebarCounts } from "./sidebar.types";

/**
 * The seller dashboard sitemap (PLAN.md §7.2) as data. `Sidebar.tsx` renders
 * whatever `resolveSidebar` returns, so moving or shipping a page is a one-line
 * change here.
 *
 * status:
 *   live    → shown.
 *   soon    → shown disabled with a "Soon" badge.
 *   planned → hidden until its task ships (then flip it to live and add the
 *             route to DASHBOARD_ROUTES; the config test enforces that).
 * `[storeId]` in an href is replaced with the selected store; such links are
 * hidden when the seller has no store.
 */

export type NavStatus = "live" | "soon" | "planned";
export type NavFeature = "storeBuilder" | "tallabyPayEarnings" | "selfDelivery";

export type NavLinkConfig = {
  key: NavKey;
  href: string;
  icon?: LucideIcon;
  countKey?: keyof SidebarCounts;
  status: NavStatus;
  feature?: NavFeature;
  /** Active only on this exact path (for parents of sibling links, e.g. …/products vs …/products/add). */
  exact?: boolean;
};

export type NavGroupConfig = {
  kind: "group";
  key: NavKey;
  icon: LucideIcon;
  feature?: NavFeature;
  /**
   * The group's own landing page (its "overview"), shown as the group's first
   * item, labelled `overviewKey`. The group label only opens or closes the
   * group and never navigates (owner, 2026-11-27).
   */
  href?: string;
  /** With `href`: the label of that first item (e.g. All products). */
  overviewKey?: NavKey;
  /** With a store-scoped `href`: the landing page when the seller has no store (else the item is hidden). */
  noStoreHref?: string;
  /** With `href`: active only on that exact path. */
  exact?: boolean;
  /** With `href`: the number shown on the group label. */
  countKey?: keyof SidebarCounts;
  items: NavLinkConfig[];
};

/** Starts a sidebar section; `label` is its small heading (`.ng` in the design). */
export type NavDivider = { kind: "divider"; label?: NavKey };

export type NavEntry = ({ kind: "link" } & NavLinkConfig) | NavGroupConfig | NavDivider;

export const SIDEBAR_CONFIG: NavEntry[] = [
  { kind: "link", key: "dashboard", href: "/", icon: LayoutDashboard, countKey: "dashboard", status: "live" },
  // Daily operations.
  { kind: "divider", label: "sectionSell" },
  {
    kind: "group",
    key: "products",
    icon: Package,
    // All products is the first item; the label only opens the group (owner, 2026-11-27).
    // Products live under their store (F-87c); with no store the old list still opens.
    href: "/stores/[storeId]/products",
    overviewKey: "manageProducts",
    noStoreHref: "/products",
    exact: true,
    countKey: "products",
    items: [
      // Adding a product opens from All products, so it has no link here (owner, 2026-12-04).
      // The store's own category and brand lists (0068, per store since 0163). Which products a store shows is in Store settings › General.
      { key: "sellerCategories", href: "/stores/[storeId]/products/categories", status: "live" },
      { key: "sellerBrands", href: "/stores/[storeId]/products/brands", status: "live" },
      // Low stock, quick restock and stock history (0125, F-10).
      { key: "inventory", href: "/stores/[storeId]/products/inventory", status: "live" },
      { key: "reviews", href: "/reviews", countKey: "reviews", status: "live" },
    ],
  },
  {
    kind: "group",
    key: "ordersGroup",
    icon: ShoppingBag,
    href: "/orders",
    overviewKey: "allOrders",
    exact: true,
    countKey: "orders",
    items: [
      // Missed orders: store checkouts with an address but no order (F-03).
      { key: "missedOrders", href: "/orders/missed", status: "live" },
      // Customers with items in a store's cart who haven't ordered (F-67).
      { key: "pendingCarts", href: "/orders/pending-carts", status: "live" },
      // Customers of a store, grouped from its orders by phone (F-01).
      { key: "customers", href: "/orders/customers", status: "live" },
      // Scan returns (F-04e) hidden for now: the /orders search finds the order (owner, 2026-10-31).
      // { key: "scanReturns", href: "/orders/scan", status: "live" },
    ],
  },
  // How orders get shipped: riders, shipping zones and rates, the fulfillment service.
  {
    kind: "group",
    key: "fulfillmentShipping",
    icon: Truck,
    items: [
      // Tracking individual orders; /shipping redirects here (P3-06).
      { key: "deliveryTracking", href: "/orders/delivery", countKey: "shipping", status: "live" },
      // Only while the selected store ships its orders itself (Shipping › "Ship it yourself"; owner, 2026-11-27).
      // The page stays open by URL: orders and delivery tracking use riders too.
      { key: "riders", href: "/orders/riders", status: "live", feature: "selfDelivery" },
      { key: "shippingSettings", href: "/stores/[storeId]/shipping", status: "live" },
      // Hidden while Tallaby offers no storage, packing or delivery (owner, 2026-10-31).
      ...(TALLABY_SERVICES_ENABLED
        ? [{ key: "fulfillment", href: "/settings/fulfillment", status: "live" } satisfies NavLinkConfig]
        : []),
    ],
  },
  // Money only: the balance, Tallaby Pay earnings and the wallet's transactions (owner, 2026-11-27).
  // Account statements (/financial) and Reports (/reports) left the sidebar; both stay open by URL.
  {
    kind: "group",
    key: "finance",
    icon: Wallet,
    items: [
      { key: "walletBalance", href: "/wallet", status: "live" },
      // The selected store's Tallaby Pay earnings (ROADMAP.md F-100f): only while the store has Tallaby Pay on as a payment method.
      { key: "tallabyPayEarnings", href: "/stores/[storeId]/earnings", status: "live", feature: "tallabyPayEarnings" },
      // Every store wallet entry, moved off /wallet (owner, 2026-11-27).
      { key: "transactions", href: "/wallet/transactions", status: "live" },
    ],
  },
  // Growing and configuring the selected store.
  { kind: "divider", label: "sectionStore" },
  // The store builder: the site itself, then what goes on it.
  {
    kind: "group",
    key: "websiteContent",
    icon: Globe,
    feature: "storeBuilder",
    href: "/stores/[storeId]/website",
    overviewKey: "websiteOverview",
    exact: true,
    // Overview, then Themes, then Edit store design (owner, 2026-11-27).
    items: [
      { key: "templates", href: "/stores/[storeId]/website/templates", status: "live" },
      { key: "websiteBuilder", href: "/stores/[storeId]/editor", status: "live" },
      { key: "designSystem", href: "/stores/[storeId]/website/design", status: "live" },
      // "Header & footer" (owner, 2026-12-03); the store's pages are managed there too.
      { key: "pages", href: "/stores/[storeId]/website/pages", status: "live" },
      { key: "domainSeo", href: "/stores/[storeId]/website/domain", status: "live" },
      // Store and page SEO, keywords and the sitemap (owner, 2026-11-09).
      { key: "seo", href: "/stores/[storeId]/website/seo", status: "live" },
      { key: "socialMedia", href: "/stores/[storeId]/website/social", status: "live" },
      { key: "forms", href: "/stores/[storeId]/website/forms", countKey: "forms", status: "live" },
      { key: "mediaLibrary", href: "/stores/[storeId]/website/media", status: "live" },
    ],
  },
  // The blog has its own group (owner, 2026-11-27); its label only opens it.
  {
    kind: "group",
    key: "blogGroup",
    icon: Newspaper,
    feature: "storeBuilder",
    items: [
      { key: "blog", href: "/stores/[storeId]/website/blog", status: "live" },
      { key: "blogCategories", href: "/stores/[storeId]/website/blog/categories", status: "live" },
    ],
  },
  // Pixels, Google Analytics and Search Console of the selected store (owner, 2026-12-02, F-120).
  {
    kind: "group",
    key: "trackingTools",
    icon: Activity,
    items: [
      { key: "pixelSettings", href: "/stores/[storeId]/tracking/pixels", status: "live" },
      { key: "googleAnalyticsSettings", href: "/stores/[storeId]/tracking/google-analytics", status: "live" },
      { key: "searchConsoleSettings", href: "/stores/[storeId]/tracking/search-console", status: "live" },
    ],
  },
  {
    kind: "group",
    key: "marketing",
    icon: Megaphone,
    items: [
      { key: "coupons", href: "/coupons", countKey: "promotions", status: "live" },
      // Store-wide discounts with no code (ROADMAP.md F-13a).
      { key: "automaticDiscounts", href: "/marketing/discounts", status: "live" },
      // Paid ads hidden: none are running and this kind of ad will be removed (owner, 2026-11-04, F-65a). The page still opens directly.
      // { key: "campaigns", href: "/marketing", countKey: "marketing", status: "live" },
      // Newsletter sign-ups from the store's sign-up forms (ROADMAP.md F-16d).
      { key: "subscribers", href: "/marketing/subscribers", status: "live" },
      // Store email campaigns + win-back (ROADMAP.md F-16a, F-16e).
      { key: "emailCampaigns", href: "/marketing/emails", status: "live" },
      // Shareable product catalog link / PDF for WhatsApp (ROADMAP.md F-11c).
      { key: "catalogShare", href: "/marketing/catalog", status: "live" },
      // App Center apps (owner, 2026-11-27): each opens its app page; Sales pop-up left Store settings.
      { key: "downsell", href: "/stores/[storeId]/apps/downsell", status: "live" },
      { key: "crossSelling", href: "/stores/[storeId]/apps/cross-sell", status: "live" },
      { key: "salesPopup", href: "/stores/[storeId]/apps/sales-popup", status: "live" },
      // The free-delivery section of Shipping settings; it links on to the minimum order (Checkout settings).
      { key: "freeShippingMinOrder", href: "/stores/[storeId]/shipping#free-shipping", status: "live" },
    ],
  },
  // Store views (SA-01) hidden: its numbers are on the home page, which links to it (owner, 2026-11-04, F-65c).
  // { kind: "link", key: "storeAnalytics", href: "/stores/[storeId]/analytics", icon: ChartLine, status: "live" },
  { kind: "link", key: "apps", href: "/stores/[storeId]/apps", icon: AppWindow, status: "live" },
  // Account-wide, not tied to the selected store.
  { kind: "divider", label: "sectionAccount" },
  {
    kind: "group",
    key: "accountHelp",
    icon: CircleUserRound,
    items: [
      // My stores lives in the store switcher at the top of the sidebar, and the old account
      // Settings page is part of Store settings (owner, 2026-11-27).
      { key: "planUsage", href: "/settings/plan", status: "live" },
      { key: "help", href: "/help", status: "live" },
    ],
  },
  // Affiliate program (F-37): referral link, rewards, withdrawals. Its own top-level link so
  // every seller sees it without opening a group (owner, 2026-11-16). The /earn URL stays.
  { kind: "link", key: "earn", href: "/earn", icon: HandCoins, status: "live" },
  // "Suggest a feature" (the public roadmap): its own top-level link (owner, 2026-11-27).
  { kind: "link", key: "roadmap", href: "/roadmap", icon: Lightbulb, status: "live" },
  // Store settings: one link, last in the list; the settings pages (General, Payment methods,
  // Checkout, Order protection, App, Sales pop-up) are in the page's own menu (owner, 2026-11-27).
  { kind: "link", key: "settingsGroup", href: "/stores/[storeId]/settings", icon: Settings, status: "live" },
];

export type ResolvedLink = {
  kind: "link";
  key: NavKey;
  href: string;
  icon?: LucideIcon;
  countKey?: keyof SidebarCounts;
  disabled: boolean;
  exact: boolean;
};

export type ResolvedGroup = {
  kind: "group";
  key: NavKey;
  icon: LucideIcon;
  /** Where the group icon goes on the icon-only (collapsed) sidebar: its first enabled item. Null when none. */
  href: string | null;
  countKey?: keyof SidebarCounts;
  items: ResolvedLink[];
};
export type ResolvedEntry = ResolvedLink | ResolvedGroup | NavDivider;

export type SidebarContext = {
  storeId: string | null;
  features: Partial<Record<NavFeature, boolean>>;
};

/** Fills in `[storeId]`; null when the href is store-scoped and no store is selected. */
function resolveHref(href: string, ctx: SidebarContext): string | null {
  if (!href.includes("[storeId]")) return href;
  return ctx.storeId ? href.replaceAll("[storeId]", ctx.storeId) : null;
}

function resolveLink(link: NavLinkConfig, ctx: SidebarContext): ResolvedLink | null {
  if (link.status === "planned") return null;
  if (link.feature && !ctx.features[link.feature]) return null;
  const href = resolveHref(link.href, ctx);
  if (!href) return null;
  return {
    kind: "link",
    key: link.key,
    href,
    icon: link.icon,
    countKey: link.countKey,
    disabled: link.status === "soon",
    exact: link.exact ?? false,
  };
}

export function resolveSidebar(config: NavEntry[], ctx: SidebarContext): ResolvedEntry[] {
  const out: ResolvedEntry[] = [];
  for (const entry of config) {
    if (entry.kind === "divider") {
      // Never first or doubled (a whole section can resolve to nothing): the later section's heading wins.
      if (out.at(-1)?.kind === "divider") out.pop();
      if (out.length) out.push(entry);
      continue;
    }
    if (entry.kind === "link") {
      const link = resolveLink(entry, ctx);
      if (link) out.push(link);
      continue;
    }
    if (entry.feature && !ctx.features[entry.feature]) continue;
    const items = entry.items.map((item) => resolveLink(item, ctx)).filter((l): l is ResolvedLink => l !== null);
    // The landing page is the first item; a store-scoped one with no store uses `noStoreHref`, else it is hidden.
    const ownHref = entry.href ? (resolveHref(entry.href, ctx) ?? entry.noStoreHref ?? null) : null;
    if (ownHref) {
      items.unshift({
        kind: "link",
        key: entry.overviewKey ?? entry.key,
        href: ownHref,
        disabled: false,
        exact: entry.exact ?? false,
      });
    }
    if (!items.length) continue;
    out.push({
      kind: "group",
      key: entry.key,
      icon: entry.icon,
      href: items.find((i) => !i.disabled)?.href ?? null,
      countKey: ownHref !== null ? entry.countKey : undefined,
      items,
    });
  }
  if (out.at(-1)?.kind === "divider") out.pop();
  return out;
}

/** A link's page without its `#section` (the pathname never has one). */
const pageOf = (href: string) => href.split("#")[0]!;

/** Whether a sidebar link is the current page (or its section). Home only matches exactly. A `#section` link matches its page. */
export function isActiveHref(pathname: string, href: string, options: { exact?: boolean } = {}): boolean {
  const page = pageOf(href);
  if (page === "/" || options.exact) return pathname === page;
  return pathname === page || pathname.startsWith(`${page}/`);
}

/** Every place the sidebar links to: top links and group items (landing pages included). */
function navTargets(entries: ResolvedEntry[]): ResolvedLink[] {
  return entries.flatMap((e) => (e.kind === "link" ? [e] : e.kind === "group" ? e.items : []));
}

/** Whether a group holds the current page. */
export function isGroupActive(group: ResolvedGroup, activeHref: string | null): boolean {
  if (!activeHref) return false;
  return group.items.some((item) => item.href === activeHref);
}

/**
 * The one sidebar link for the current page: the most specific link that
 * matches, so /settings/plan picks Plan & usage rather than Settings, and only
 * one group opens. Null when no link
 * matches. A `#section` link counts as its page, and on a tie the earlier
 * link wins, so the Shipping settings page lights Shipping settings, not
 * Marketing tools › Free shipping & minimum order.
 */
export function findActiveHref(entries: ResolvedEntry[], pathname: string): string | null {
  let best: string | null = null;
  for (const link of navTargets(entries)) {
    if (link.disabled || !isActiveHref(pathname, link.href, { exact: link.exact })) continue;
    if (!best || pageOf(link.href).length > pageOf(best).length) best = link.href;
  }
  return best;
}

/**
 * Store-builder rollout flag (PLAN.md P3-01): STORE_BUILDER_SELLER_IDS = "all" or a comma list of seller ids.
 * Unset means "all" (released to every seller, 2026-10-18); set it to a list, or empty, to narrow or switch it off.
 */
export function storeBuilderEnabled(sellerId: string, flag = process.env.STORE_BUILDER_SELLER_IDS ?? "all"): boolean {
  const value = flag.trim();
  if (value === "all") return true;
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .includes(sellerId);
}
