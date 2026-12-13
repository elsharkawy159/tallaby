import type { LucideIcon } from "lucide-react";
import { STORE_PRODUCTS_PATTERN as PRODUCTS } from "@/lib/products/product-routes.lib";
import { TALLABY_SERVICES_ENABLED } from "@workspace/lib/fulfillment";
import {
  AppWindow,
  Activity,
  ArrowLeftRight,
  BadgePercent,
  BellRing,
  Banknote,
  PhoneMissed,
  // ScanBarcode, // scan returns hidden (owner, 2026-10-31)
  LayoutGrid,
  Palette,
  Share2,
  LayoutTemplate,
  Map as MapIcon,
  LayoutDashboard,
  Bike,
  ChartLine,
  ChartNoAxesCombined,
  CircleHelp,
  ClipboardList,
  CreditCard,
  DollarSign,
  FileBarChart,
  FileText,
  ReceiptText,
  FolderTree,
  Trash2,
  Boxes,
  Gem,
  Globe,
  SearchCheck,
  Gift,
  Percent,
  HandCoins,
  Images,
  Mail,
  MailCheck,
  Newspaper,
  MapPinned,
  Package,
  PackagePlus,
  PanelTop,
  Bell,
  Headphones,
  ShieldCheck,
  Smartphone,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
  Tag,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  Warehouse,
} from "lucide-react";

/** Orders and Customers live under their store since F-145d; the old /orders addresses redirect there. */
const ORDERS = "/stores/[storeId]/orders";
const CUSTOMERS = "/stores/[storeId]/customers";
/** Account pages that moved under the store in F-145d part 2: they keep their palette spot. */
const MOVED_ACCOUNT_ROUTES = new Set([
  "/stores/[storeId]/reviews",
  "/stores/[storeId]/subscribers",
  "/stores/[storeId]/coupons",
  "/stores/[storeId]/marketing/discounts",
  "/stores/[storeId]/marketing/emails",
  "/stores/[storeId]/marketing/catalog",
  "/stores/[storeId]/insights/reports",
]);

/** Keys under the `nav` message namespace. */
export type NavKey =
  | "dashboard"
  | "orders"
  | "products"
  | "manageProducts"
  | "addProducts"
  | "editProduct"
  | "reviews"
  | "promotions"
  | "advertiseProducts"
  | "accountStatements"
  | "reports"
  | "help"
  | "settings"
  | "fulfillment"
  // Sidebar groups and items added with the multi-store sitemap (PLAN.md §7.2)
  | "ordersGroup"
  | "allOrders"
  | "missedOrders"
  | "pendingCarts"
  | "downsell"
  | "crossSelling"
  | "freeShippingMinOrder"
  | "customers"
  | "scanReturns"
  | "deliveryTracking"
  | "fulfillmentShipping"
  | "riders"
  | "shippingSettings"
  | "websiteContent"
  | "websiteOverview"
  | "websiteBuilder"
  | "templates"
  | "designSystem"
  | "pages"
  | "domainSeo"
  | "seo"
  | "socialMedia"
  | "blogGroup"
  | "blog"
  | "blogCategories"
  | "forms"
  | "mediaLibrary"
  // Tracking tools (F-120)
  | "trackingTools"
  | "pixelSettings"
  | "googleAnalyticsSettings"
  | "searchConsoleSettings"
  | "marketing"
  | "apps"
  | "finance"
  | "settingsGroup"
  | "storeSettings"
  | "general"
  | "catalog"
  | "paymentMethods"
  | "checkoutForm"
  | "orderProtection"
  | "storeApp"
  | "salesPopup"
  | "policies"
  | "businessContact"
  | "phoneAlerts"
  | "myStores"
  | "planUsage"
  | "wallet"
  // Sidebar regrouping (operations / grow / account & help)
  | "walletBalance"
  // Tallaby Pay earnings of a store (F-100f)
  | "tallabyPayEarnings"
  // Store wallet entries, moved off /wallet (owner, 2026-11-27)
  | "transactions"
  | "coupons"
  | "campaigns"
  | "subscribers"
  | "automaticDiscounts"
  | "emailCampaigns"
  | "catalogShare"
  | "accountHelp"
  | "sellerCategories"
  | "sellerBrands"
  | "productTrash"
  // Tallaby Souq listing switch (F-118f)
  | "tallabySouq"
  | "inventory"
  | "storeAnalytics"
  | "roadmap"
  // Affiliate program (F-37)
  | "earn"
  // Sidebar section headings
  | "sectionSell"
  | "sectionStore"
  | "sectionAccount"
  // Sidebar v2 (F-145b)
  | "customersGroup"
  | "insights"
  | "offers";

export interface DashboardRoute {
  /** A path, or a pattern with `[storeId]` for store-scoped pages. */
  href: string;
  title: NavKey;
  /** Section shown before the title in the header, e.g. Products › Add products. */
  parent?: NavKey;
  parentHref?: string;
  icon: LucideIcon;
  /** Keeps its header title but stays out of the command palette. */
  hiddenFromPalette?: boolean;
  /** Listed in the palette only while the selected store has this sidebar feature on (sidebar.config.ts NavFeature). */
  feature?: "selfDelivery";
  /** Other words the command palette finds it by. */
  keywords?: readonly string[];
}

/**
 * Every dashboard page, in sidebar order. Used by the command palette and the
 * header title; the sidebar config test checks every sidebar link is here.
 * Pages with no sidebar link (/marketing, the store settings pages, …) keep their header title.
 */
export const DASHBOARD_ROUTES: DashboardRoute[] = [
  { href: "/", title: "dashboard", icon: LayoutDashboard },
  // Under their store since F-87c; the old /products URLs redirect there.
  { href: PRODUCTS, title: "manageProducts", parent: "products", parentHref: PRODUCTS, icon: Package },
  { href: `${PRODUCTS}/add`, title: "addProducts", parent: "products", parentHref: PRODUCTS, icon: PackagePlus },
  { href: `${PRODUCTS}/categories`, title: "sellerCategories", parent: "products", parentHref: PRODUCTS, icon: FolderTree },
  { href: `${PRODUCTS}/brands`, title: "sellerBrands", parent: "products", parentHref: PRODUCTS, icon: Tag },
  { href: `${PRODUCTS}/inventory`, title: "inventory", parent: "products", parentHref: PRODUCTS, icon: Boxes },
  { href: "/stores/[storeId]/reviews", title: "reviews", parent: "customersGroup", icon: Star },
  { href: ORDERS, title: "orders", parent: "ordersGroup", icon: ShoppingBag },
  { href: `${ORDERS}/missed`, title: "missedOrders", parent: "ordersGroup", icon: PhoneMissed },
  { href: `${ORDERS}/pending-carts`, title: "pendingCarts", parent: "ordersGroup", icon: ShoppingCart },
  { href: CUSTOMERS, title: "customers", parent: "customersGroup", icon: Users },
  // Scan returns hidden for now (owner, 2026-10-31).
  // { href: "/orders/scan", title: "scanReturns", parent: "ordersGroup", icon: ScanBarcode },
  { href: `${ORDERS}/delivery`, title: "deliveryTracking", parent: "ordersGroup", icon: Truck },
  { href: `${ORDERS}/riders`, title: "riders", parent: "ordersGroup", icon: Bike, feature: "selfDelivery" },
  { href: "/stores/[storeId]/shipping", title: "shippingSettings", parent: "fulfillmentShipping", icon: MapPinned },
  // Hidden while Tallaby offers no storage, packing or delivery (owner, 2026-10-31).
  ...(TALLABY_SERVICES_ENABLED
    ? [{ href: "/settings/fulfillment", title: "fulfillment", parent: "fulfillmentShipping", icon: Warehouse } satisfies DashboardRoute]
    : []),
  { href: "/wallet", title: "walletBalance", parent: "finance", icon: Wallet },
  // Only stores with Tallaby Pay have it (F-100f), so it stays out of the command palette.
  { href: "/stores/[storeId]/earnings", title: "tallabyPayEarnings", parent: "insights", icon: Banknote, hiddenFromPalette: true },
  { href: "/wallet/transactions", title: "transactions", parent: "finance", icon: ReceiptText },
  // Insights in the sidebar since F-145 (owner, 2026-12-13).
  { href: "/financial", title: "accountStatements", parent: "insights", icon: DollarSign },
  { href: "/stores/[storeId]/insights/reports", title: "reports", parent: "insights", icon: FileBarChart },
  { href: "/stores/[storeId]/website", title: "websiteOverview", parent: "websiteContent", icon: Globe },
  { href: "/stores/[storeId]/website/templates", title: "templates", parent: "websiteContent", icon: LayoutGrid },
  { href: "/stores/[storeId]/editor", title: "websiteBuilder", parent: "websiteContent", icon: LayoutTemplate },
  { href: "/stores/[storeId]/website/design", title: "designSystem", parent: "websiteContent", icon: Palette },
  { href: "/stores/[storeId]/website/pages", title: "pages", parent: "websiteContent", icon: PanelTop, keywords: ["pages", "menu", "navbar", "الصفحات", "القائمة"] },
  { href: "/stores/[storeId]/website/domain", title: "domainSeo", parent: "websiteContent", icon: Globe },
  { href: "/stores/[storeId]/website/seo", title: "seo", parent: "websiteContent", icon: SearchCheck },
  { href: "/stores/[storeId]/website/social", title: "socialMedia", parent: "websiteContent", icon: Share2 },
  { href: "/stores/[storeId]/website/forms", title: "forms", parent: "websiteContent", icon: ClipboardList },
  { href: "/stores/[storeId]/website/media", title: "mediaLibrary", parent: "websiteContent", icon: Images },
  { href: "/stores/[storeId]/website/blog", title: "blog", parent: "websiteContent", icon: Newspaper },
  { href: "/stores/[storeId]/website/blog/categories", title: "blogCategories", parent: "websiteContent", icon: FolderTree },
  // Tracking tools (owner, 2026-12-02, F-120): the same store apps, on simple pages of their own.
  { href: "/stores/[storeId]/tracking/pixels", title: "pixelSettings", parent: "trackingTools", icon: Activity },
  { href: "/stores/[storeId]/tracking/google-analytics", title: "googleAnalyticsSettings", parent: "trackingTools", icon: ChartNoAxesCombined },
  { href: "/stores/[storeId]/tracking/search-console", title: "searchConsoleSettings", parent: "trackingTools", icon: SearchCheck },
  { href: "/stores/[storeId]/coupons", title: "coupons", parent: "marketing", icon: Gift },
  { href: "/stores/[storeId]/marketing/discounts", title: "automaticDiscounts", parent: "marketing", icon: Percent },
  // Paid ads: reachable only by its URL for now (owner, 2026-11-04, F-65a).
  { href: "/marketing", title: "campaigns", parent: "marketing", icon: TrendingUp, hiddenFromPalette: true },
  { href: "/stores/[storeId]/subscribers", title: "subscribers", parent: "customersGroup", icon: MailCheck },
  { href: "/stores/[storeId]/marketing/emails", title: "emailCampaigns", parent: "marketing", icon: Mail },
  { href: "/stores/[storeId]/marketing/catalog", title: "catalogShare", parent: "marketing", icon: Share2 },
  // Every offer tool on one page (F-145f).
  {
    href: "/stores/[storeId]/offers",
    title: "offers",
    parent: "marketing",
    icon: BadgePercent,
    keywords: ["cross-sell", "downsell", "bundles", "quantity offers", "sales pop-up", "عروض", "حزم", "عروض الكمية"],
  },
  // App Center apps in Marketing tools (owner, 2026-11-27); their /settings tab resolves here by prefix.
  { href: "/stores/[storeId]/apps/downsell", title: "downsell", parent: "marketing", icon: ArrowLeftRight },
  { href: "/stores/[storeId]/apps/cross-sell", title: "crossSelling", parent: "marketing", icon: Boxes },
  { href: "/stores/[storeId]/apps/sales-popup", title: "salesPopup", parent: "marketing", icon: BellRing },
  // A section of Shipping settings: the page keeps its own title (the exact match above wins).
  { href: "/stores/[storeId]/shipping#free-shipping", title: "freeShippingMinOrder", parent: "marketing", icon: Truck, hiddenFromPalette: true },
  { href: "/stores/[storeId]/insights/visits", title: "storeAnalytics", parent: "insights", icon: ChartLine },
  { href: "/stores/[storeId]/apps", title: "apps", icon: AppWindow },
  { href: "/stores/[storeId]/settings", title: "general", parent: "settingsGroup", icon: Store },
  { href: "/stores/[storeId]/settings/payments", title: "paymentMethods", parent: "settingsGroup", icon: CreditCard },
  { href: "/stores/[storeId]/settings/checkout", title: "checkoutForm", parent: "settingsGroup", icon: ClipboardList },
  { href: "/stores/[storeId]/settings/protection", title: "orderProtection", parent: "settingsGroup", icon: ShieldCheck },
  { href: "/stores/[storeId]/settings/app", title: "storeApp", parent: "settingsGroup", icon: Smartphone },
  // Seller-account pages in the store settings menu (moved from /settings, owner 2026-11-27).
  { href: "/stores/[storeId]/settings/policies", title: "policies", parent: "settingsGroup", icon: FileText },
  { href: "/stores/[storeId]/settings/contact", title: "businessContact", parent: "settingsGroup", icon: Headphones },
  { href: "/stores/[storeId]/settings/notifications", title: "phoneAlerts", parent: "settingsGroup", icon: Bell },
  // Moved from Products (owner, 2026-11-27).
  { href: "/stores/[storeId]/settings/trash", title: "productTrash", parent: "settingsGroup", icon: Trash2 },
  { href: "/stores/[storeId]/settings/souq", title: "tallabySouq", parent: "settingsGroup", icon: ShoppingBag },
  { href: "/stores", title: "myStores", parent: "accountHelp", icon: Store },
  { href: "/settings/plan", title: "planUsage", parent: "accountHelp", icon: Gem },
  { href: "/help", title: "help", parent: "accountHelp", icon: CircleHelp },
  // Top-level sidebar links, so no parent in the header ("Suggest a feature" since 2026-11-27, owner).
  { href: "/earn", title: "earn", icon: HandCoins },
  { href: "/roadmap", title: "roadmap", icon: MapIcon },
];

const EDIT_PRODUCT: DashboardRoute = {
  href: `${PRODUCTS}/[productId]/edit`,
  title: "editProduct",
  parent: "products",
  parentHref: PRODUCTS,
  icon: Package,
  hiddenFromPalette: true,
};

/** The page a theme's link on themes.tallaby.com opens (F-122c): no sidebar link, only its header title. */
const USE_THEME: DashboardRoute = { href: "/themes/use", title: "templates", parent: "websiteContent", icon: LayoutGrid, hiddenFromPalette: true };

const LIST_PRODUCTS = DASHBOARD_ROUTES.find((route) => route.href === PRODUCTS)!;

const UUID = "[0-9a-fA-F-]{36}";
const STORE_IN_PATH = new RegExp(`^/stores/(${UUID})(?=/|$)`);
const EDIT_PRODUCT_PATH = new RegExp(`^/stores/${UUID}/products/[^/]+/edit/?$`);

function routeRegex(href: string, prefix: boolean): RegExp {
  const escaped = href
    .split("[storeId]")
    .map((part) => part.replace(/[.*+?^${}()|\\]/g, "\\$&"))
    .join(UUID);
  return new RegExp(`^${escaped}${prefix ? "/" : "/?$"}`);
}

/** True for store-scoped route patterns such as `/stores/[storeId]/settings`. */
export const isStoreScopedHref = (href: string) => href.includes("[storeId]");

/** Fills `[storeId]` in a route pattern; null when it needs a store and there is none. */
export function fillStoreHref(href: string, storeId: string | null | undefined): string | null {
  if (!isStoreScopedHref(href)) return href;
  return storeId ? href.replaceAll("[storeId]", storeId) : null;
}

/**
 * The Products pages moved under their store in F-87c but were account-wide
 * pages before, so they stay in the palette, filled with the selected store.
 * So do the Offers page (F-145f) and the pages that moved under the store in
 * F-145d (Orders, Customers, Reviews, Subscribers, Coupons, Marketing, Reports).
 * Other store-scoped pages are still left out.
 */
const keepsPaletteSpot = (href: string) =>
  href === PRODUCTS ||
  href.startsWith(`${PRODUCTS}/`) ||
  href === "/stores/[storeId]/offers" ||
  // Orders, Customers and the pages below were account pages too (F-145d).
  href === ORDERS ||
  href.startsWith(`${ORDERS}/`) ||
  href === CUSTOMERS ||
  MOVED_ACCOUNT_ROUTES.has(href);

/** The pages the command palette lists (fill store-scoped ones with `fillStoreHref`). */
export const COMMAND_PALETTE_ROUTES = DASHBOARD_ROUTES.filter(
  (route) => (!isStoreScopedHref(route.href) || keepsPaletteSpot(route.href)) && !route.hiddenFromPalette,
);

/**
 * Resolve the header title for a pathname; falls back to the closest section.
 * A store-scoped `parentHref` gets the pathname's store.
 */
export function resolveDashboardRoute(pathname: string): DashboardRoute {
  const route = matchDashboardRoute(pathname);
  if (!route.parentHref || !isStoreScopedHref(route.parentHref)) return route;
  const parentHref = fillStoreHref(route.parentHref, STORE_IN_PATH.exec(pathname)?.[1]);
  return { ...route, parentHref: parentHref ?? undefined };
}

function matchDashboardRoute(pathname: string): DashboardRoute {
  if (EDIT_PRODUCT_PATH.test(pathname)) return EDIT_PRODUCT;
  if (pathname === USE_THEME.href) return USE_THEME;
  // The old list, still shown to a seller with no store (app/(main)/products).
  if (pathname === "/products" || pathname === "/products/") return { ...LIST_PRODUCTS, href: "/products", parentHref: "/products" };

  const exact = DASHBOARD_ROUTES.find((route) => routeRegex(route.href, false).test(pathname));
  if (exact) return exact;

  // Longest prefix wins so /settings/x resolves to Settings, not Dashboard.
  const prefix = DASHBOARD_ROUTES.filter(
    (route) => route.href !== "/" && routeRegex(route.href, true).test(pathname)
  ).sort((a, b) => b.href.length - a.href.length)[0];

  return prefix ?? DASHBOARD_ROUTES[0]!;
}
