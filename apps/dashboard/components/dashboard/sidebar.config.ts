import type { LucideIcon } from "lucide-react";
import {
  AppWindow,
  ChartLine,
  CircleHelp,
  Gem,
  Globe,
  HandCoins,
  Handshake,
  LayoutDashboard,
  Lightbulb,
  Link2,
  Megaphone,
  Package,
  Settings,
  ShoppingBag,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import type { StaffPermission } from "@workspace/lib/staff";
import type { NavKey } from "../layout/dashboard-routes.lib";
import { lockPlan, type LockedFeature, type LockPlan } from "./plan-lock.lib";
import type { SidebarCounts } from "./sidebar.types";

/**
 * The seller dashboard sitemap (docs/dashboard-ux-map.md §9.1, F-145) as data.
 * `Sidebar.tsx` renders whatever `resolveSidebar` returns, so moving or
 * shipping a page is a one-line change here.
 *
 * status:
 *   live    → shown.
 *   soon    → shown disabled with a "Soon" badge.
 *   planned → hidden until its task ships (then flip it to live). The command
 *             palette lists every live link (command-palette-pages.lib.ts).
 * `[storeId]` in an href is replaced with the selected store; such links are
 * hidden when the seller has no store.
 */

export type NavStatus = "live" | "soon" | "planned";
export type NavFeature = "storeBuilder" | "tallabyPayEarnings" | "selfDelivery" | "talent";

export type NavLinkConfig = {
  key: NavKey;
  href: string;
  icon?: LucideIcon;
  /** A grey number of things waiting (active deliveries, new form entries). Plain totals get no badge (F-145). */
  countKey?: keyof SidebarCounts;
  status: NavStatus;
  feature?: NavFeature;
  /** Active only on this exact path (for parents of sibling links, e.g. …/products vs …/products/add). */
  exact?: boolean;
  /** Listed only while the user has no store: with one, the page is in the Store settings menu (F-191). */
  noStoreOnly?: boolean;
  /** Opens in a new tab (a page outside the dashboard frame). */
  newTab?: boolean;
  /** A small "New" pill beside a page that just shipped. Remove the flag when it is no longer news. */
  badge?: "new";
  /** Only a paid plan has this page (F-204): a Plus or Pro pill shows while the store owner's plan lacks it. */
  planFeature?: LockedFeature;
  /** Rendered with extra data: `wallet` shows the balance and the trial's days left. */
  slot?: "wallet";
  /**
   * Shown in a store shared with the user (F-09c) only to a staff member whose
   * role has this permission (`"member"`: any member). Unset: owner only, so
   * every link is hidden from staff by default. Set it only once the page
   * checks requireStoreAccess with the same permission (F-09d). Presentation
   * only: the page is the guard.
   */
  staff?: StaffPermission | "member";
};

export type NavGroupConfig = {
  kind: "group";
  key: NavKey;
  icon: LucideIcon;
  feature?: NavFeature;
  /**
   * The group's own landing page (its "overview"), shown as the group's first
   * item, labelled `overviewKey`. The group label links to the group's first
   * page (this one, or the first item) and opens the list, which shows the
   * other pages (owner, 2026-12-31; was open-or-close only, 2026-11-27).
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
  /** With `href`: who sees the landing page in a shared store (NavLinkConfig.staff). */
  staff?: StaffPermission | "member";
  items: NavLinkConfig[];
};

/** Starts a sidebar section; `label` is its small heading (`.ng` in the design). */
export type NavDivider = { kind: "divider"; label?: NavKey };

export type NavEntry = ({ kind: "link" } & NavLinkConfig) | NavGroupConfig | NavDivider;

/**
 * The store block first (everything about the selected store), then the
 * account block (money, plan and help) below a divider (owner, 2026-12-13,
 * F-145). Store pages live under `/stores/<id>/` (F-145d). Domain has its own
 * link (owner, 2026-12-27) and stays in the Store settings hub too, with SEO,
 * social links, delivery prices and the tracking tools; language, theme, install app and log out in the profile menu.
 */
export const SIDEBAR_CONFIG: NavEntry[] = [
  { kind: "link", key: "dashboard", href: "/", icon: LayoutDashboard, status: "live" },
  {
    kind: "group",
    key: "ordersGroup",
    icon: ShoppingBag,
    // Orders live under their store (F-145d); with no store, /orders sends the seller to My stores.
    href: "/stores/[storeId]/orders",
    noStoreHref: "/orders",
    overviewKey: "allOrders",
    exact: true,
    // The to-do count: orders waiting to be prepared (countOrdersAwaitingPrep).
    countKey: "orders",
    // Staff tags (F-09d): each page checks requireStoreAccess with the same permission.
    staff: "orders.view",
    items: [
      // Missed orders: store checkouts with an address but no order (F-03).
      { key: "missedOrders", href: "/stores/[storeId]/orders/missed", status: "live", staff: "orders.view" },
      // Customers with items in a store's cart who haven't ordered (F-67).
      { key: "pendingCarts", href: "/stores/[storeId]/orders/pending-carts", status: "live", staff: "orders.view" },
      // Daily work on orders, so it sits with them (D2); /shipping redirects here (P3-06).
      { key: "deliveryTracking", href: "/stores/[storeId]/orders/delivery", countKey: "shipping", status: "live", staff: "orders.view" },
      // Only while the selected store ships its orders itself (owner, 2026-11-27); the page stays open by URL.
      // Riders are the owner's people, shared by every store: owner only (F-09d).
      { key: "riders", href: "/stores/[storeId]/orders/riders", status: "live", feature: "selfDelivery" },
      // Scan returns (F-04e) stay hidden: the /orders search finds the order (owner, 2026-10-31).
    ],
  },
  {
    kind: "group",
    key: "products",
    icon: Package,
    // Products live under their store (F-87c); with no store the old list still opens.
    href: "/stores/[storeId]/products",
    overviewKey: "manageProducts",
    noStoreHref: "/products",
    exact: true,
    // Staff tags (F-09d): the Products pages have no read-only mode, so they need products.view.
    staff: "products.view",
    items: [
      // Adding a product opens from All products, so it has no link here (owner, 2026-12-04).
      { key: "sellerCategories", href: "/stores/[storeId]/products/categories", status: "live", staff: "products.view" },
      { key: "sellerBrands", href: "/stores/[storeId]/products/brands", status: "live", staff: "products.view" },
      // Low stock, quick restock and stock history (0125, F-10).
      { key: "inventory", href: "/stores/[storeId]/products/inventory", status: "live", staff: "products.view" },
    ],
  },
  // Customers as their own section (owner, 2026-12-13).
  {
    kind: "group",
    key: "customersGroup",
    icon: Users,
    items: [
      // Customers of a store, grouped from its orders by phone (F-01).
      { key: "customers", href: "/stores/[storeId]/customers", status: "live", staff: "customers.view" },
      // Reviews and questions: answering is product work (products.view, F-09d).
      { key: "reviews", href: "/stores/[storeId]/reviews", status: "live", staff: "products.view" },
      // Newsletter sign-ups from the store's sign-up forms (F-16d): marketing.view, and the page also needs customers.view (F-09d).
      { key: "subscribers", href: "/stores/[storeId]/subscribers", status: "live", staff: "marketing.view" },
    ],
  },
  {
    kind: "group",
    key: "marketing",
    icon: Megaphone,
    // Staff tags (F-09d): marketing.view (manager, media buyer); tracking has its own switch, tracking.manage (F-196).
    items: [
      // Cross-sell, downsell, bundles, discounts, pop-ups and the rest, each with its switch (F-193).
      { key: "marketingTools", href: "/stores/[storeId]/marketing/tools", status: "live", staff: "marketing.view" },
      { key: "coupons", href: "/stores/[storeId]/coupons", status: "live", staff: "marketing.view" },
      // Store email campaigns + win-back (F-16a, F-16e). Buying email credits stays owner only.
      { key: "emailCampaigns", href: "/stores/[storeId]/marketing/emails", status: "live", staff: "marketing.view" },
      // The store's own affiliates, on paid plans (F-199); Free sees what it is. "Earn with Tallaby" is ours.
      { key: "affiliates", href: "/stores/[storeId]/marketing/affiliates", status: "live", staff: "marketing.view" },
      // Hidden: hardly anyone used it (owner, 2026-12-29, F-190). The page still opens from old links, and Products › Share catalog stays.
      // { key: "catalogShare", href: "/stores/[storeId]/marketing/catalog", status: "live", staff: "marketing.view" },
      // Pixels, Google Analytics, Search Console and product feeds (F-193; Store settings until then).
      { key: "tracking", href: "/stores/[storeId]/marketing/tracking", status: "live", staff: "tracking.manage" },
    ],
  },
  // Reports (F-191; was Insights, F-145). Expenses, like product costs, are the owner's only.
  {
    kind: "group",
    key: "insights",
    icon: ChartLine,
    items: [
      // Staff tags (F-09d): reports.view (manager), with no wallet, fee or payout figure.
      { key: "reports", href: "/stores/[storeId]/reports", status: "live", staff: "reports.view" },
      { key: "storeAnalytics", href: "/stores/[storeId]/reports/statistics", status: "live", staff: "reports.view" },
      { key: "reportProducts", href: "/stores/[storeId]/reports/products", status: "live", staff: "reports.view", planFeature: "advancedReports" },
      { key: "reportChannels", href: "/stores/[storeId]/reports/channels", status: "live", staff: "reports.view", planFeature: "advancedReports" },
      { key: "reportExpenses", href: "/stores/[storeId]/reports/expenses", status: "live" },
      // The selected store's Tallaby Pay earnings (F-100f): only while the store has Tallaby Pay on. Owner only.
      { key: "tallabyPayEarnings", href: "/stores/[storeId]/earnings", status: "live", feature: "tallabyPayEarnings" },
    ],
  },
  // The store builder: the site itself, then what goes on it.
  {
    kind: "group",
    key: "websiteContent",
    icon: Globe,
    feature: "storeBuilder",
    href: "/stores/[storeId]/website",
    overviewKey: "websiteOverview",
    exact: true,
    // Staff tags (F-09d): each page checks website.manage; the media library media.view (products staff too).
    staff: "website.manage",
    // The editor opens from "Edit website" on the overview, not from here (owner, 2026-12-31).
    items: [
      { key: "templates", href: "/stores/[storeId]/website/templates", status: "live", staff: "website.manage" },
      { key: "designSystem", href: "/stores/[storeId]/website/design", status: "live", staff: "website.manage" },
      // "Header & footer" (owner, 2026-12-03); the store's pages are managed there too.
      { key: "pages", href: "/stores/[storeId]/website/pages", status: "live", staff: "website.manage" },
      // Blog categories open from the blog page.
      { key: "blog", href: "/stores/[storeId]/website/blog", status: "live", staff: "website.manage" },
      // The submissions inbox on it shows only with customers.view.
      { key: "forms", href: "/stores/[storeId]/website/forms", countKey: "forms", status: "live", staff: "website.manage" },
      { key: "mediaLibrary", href: "/stores/[storeId]/website/media", status: "live", staff: "media.view" },
    ],
  },
  // Connect or buy the store's own domain (owner, 2026-12-27, F-133). Owner only, like the page.
  { kind: "link", key: "domain", href: "/stores/[storeId]/settings/domain", icon: Link2, status: "live" },
  // Staff (F-09d): the App Center with integrations.manage; owner-only apps (payments, API, AI agents) 404 for staff.
  { kind: "link", key: "apps", href: "/stores/[storeId]/apps", icon: AppWindow, status: "live", staff: "integrations.manage" },
  // Opens the settings hub; its pages are in the page's own menu (owner, 2026-11-27).
  // Staff (F-09d): store.settings; the menu lists only the pages the role may open.
  { kind: "link", key: "settingsGroup", href: "/stores/[storeId]/settings", icon: Settings, status: "live", staff: "store.settings" },
  // Account-wide, not tied to the selected store.
  { kind: "divider", label: "sectionAccount" },
  // Wallet › Transactions opens from the wallet page.
  { kind: "link", key: "wallet", href: "/wallet", icon: Wallet, status: "live", slot: "wallet" },
  { kind: "link", key: "planUsage", href: "/settings/plan", icon: Gem, status: "live", noStoreOnly: true },
  // Affiliate program (F-37): referral link, rewards, withdrawals.
  { kind: "link", key: "earn", href: "/earn", icon: HandCoins, status: "live" },
  // Approved services a seller can contact a freelancer about (F-182). Listed once `talent_open` is on (F-189).
  { kind: "link", key: "freelancers", href: "/freelancers", icon: Handshake, status: "live", badge: "new", feature: "talent" },
  { kind: "link", key: "help", href: "/help", icon: CircleHelp, status: "live" },
  // The public roadmap is outside the dashboard frame (anyone can open it, signed in or not; the
  // (main) layout would send a visitor to sign up), so it opens in a new tab.
  { kind: "link", key: "roadmap", href: "/roadmap", icon: Lightbulb, status: "live", newTab: true },
];

export type ResolvedLink = {
  kind: "link";
  key: NavKey;
  href: string;
  icon?: LucideIcon;
  countKey?: keyof SidebarCounts;
  disabled: boolean;
  exact: boolean;
  newTab?: boolean;
  badge?: "new";
  /** The plan that has this page, when the store owner's plan does not. */
  planBadge?: LockPlan;
  slot?: "wallet";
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
  /** What the store OWNER's plan lacks (F-204): those links get a plan pill. */
  lockedFeatures?: readonly LockedFeature[];
  /**
   * Set when the current store is one shared with the user (F-09c): the
   * role's permissions. Only links tagged `staff` with a granted permission
   * show, plus the shared store's own page; every owner-only link (wallet,
   * plan, earnings, settings, apps, …) is hidden. Presentation only.
   */
  staff?: { permissions: readonly StaffPermission[] } | null;
};

/** Whether a staff member may see an entry tagged `tag` (untagged: never). */
function staffSees(tag: StaffPermission | "member" | undefined, ctx: SidebarContext): boolean {
  if (!ctx.staff) return true;
  if (!tag) return false;
  return tag === "member" || ctx.staff.permissions.includes(tag);
}

/** Fills in `[storeId]`; null when the href is store-scoped and no store is selected. */
function resolveHref(href: string, ctx: SidebarContext): string | null {
  if (!href.includes("[storeId]")) return href;
  return ctx.storeId ? href.replaceAll("[storeId]", ctx.storeId) : null;
}

function resolveLink(link: NavLinkConfig, ctx: SidebarContext): ResolvedLink | null {
  if (link.status === "planned") return null;
  if (link.noStoreOnly && ctx.storeId) return null;
  if (!staffSees(link.staff, ctx)) return null;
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
    ...(link.newTab ? { newTab: true } : {}),
    ...(link.badge ? { badge: link.badge } : {}),
    ...(link.planFeature && ctx.lockedFeatures?.includes(link.planFeature) ? { planBadge: lockPlan(link.planFeature) } : {}),
    ...(link.slot ? { slot: link.slot } : {}),
  };
}

export function resolveSidebar(config: NavEntry[], ctx: SidebarContext): ResolvedEntry[] {
  const out: ResolvedEntry[] = [];
  // A shared store opens on its own page (lib/staff/staff-access.lib.ts staffLandingPath).
  if (ctx.staff && ctx.storeId) {
    out.push({ kind: "link", key: "sharedStore", href: `/stores/${ctx.storeId}/team-access`, icon: UserRound, disabled: false, exact: true });
  }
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
    const ownHref = entry.href && staffSees(entry.staff, ctx) ? (resolveHref(entry.href, ctx) ?? entry.noStoreHref ?? null) : null;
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
 * matches, so …/orders/delivery picks Delivery tracking rather than All
 * orders, and only one group opens. Null when no link matches. A `#section`
 * link counts as its page, but the page's own link beats it (…/apps lights
 * Apps, not Marketing › Sales apps); otherwise on a tie the earlier link wins.
 */
export function findActiveHref(entries: ResolvedEntry[], pathname: string): string | null {
  let best: string | null = null;
  for (const link of navTargets(entries)) {
    if (link.disabled || !isActiveHref(pathname, link.href, { exact: link.exact })) continue;
    const length = pageOf(link.href).length;
    const bestLength = best === null ? -1 : pageOf(best).length;
    const plainBeatsSection = length === bestLength && best !== null && best.includes("#") && !link.href.includes("#");
    if (length > bestLength || plainBeatsSection) best = link.href;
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
