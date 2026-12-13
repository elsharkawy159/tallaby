import { describe, expect, it } from "vitest";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { COMMAND_PALETTE_ROUTES, DASHBOARD_ROUTES, fillStoreHref, resolveDashboardRoute } from "../layout/dashboard-routes.lib";
import {
  SIDEBAR_CONFIG,
  findActiveHref,
  isActiveHref,
  isGroupActive,
  resolveSidebar,
  storeBuilderEnabled,
  type NavEntry,
  type ResolvedGroup,
  type ResolvedLink,
} from "./sidebar.config";

const STORE = "33333333-3333-4333-8333-333333333333";
/** The Products pages of STORE (under their store since F-87c). */
const P = `/stores/${STORE}/products`;
const S = `/stores/${STORE}`;

describe("storeBuilderEnabled", () => {
  const SELLER = "11111111-1111-4111-8111-111111111111";

  it("is on for every seller when the flag is unset or 'all'", () => {
    expect(storeBuilderEnabled(SELLER, undefined)).toBe(true);
    expect(storeBuilderEnabled(SELLER, " all ")).toBe(true);
  });

  it("can still be limited to a list or switched off", () => {
    expect(storeBuilderEnabled(SELLER, `x, ${SELLER}`)).toBe(true);
    expect(storeBuilderEnabled(SELLER, "x,y")).toBe(false);
    expect(storeBuilderEnabled(SELLER, "")).toBe(false);
  });
});

type AnyLink = { href: string; key: string; status?: string };
type AnyGroup = { key: string; href?: string | null; overviewKey?: string; items: AnyLink[] };
/**
 * Every link in the sidebar. Resolved groups already list their landing page
 * as the first item; in the config it is the group's `href` + `overviewKey`.
 */
const allLinks = (entries: readonly { kind: string }[]): AnyLink[] =>
  entries.flatMap((e) => {
    if (e.kind === "link") return [e as unknown as AnyLink];
    if (e.kind !== "group") return [];
    const g = e as unknown as AnyGroup;
    const own = g.href && g.overviewKey ? [{ href: g.href, key: g.overviewKey, status: "live" }] : [];
    return [...own, ...g.items];
  });

/** Top-level keys, with dividers shown as "|". */
const topLevel = (entries: { kind: string; key?: string }[]) => entries.map((e) => (e.kind === "divider" ? "|" : e.key));

const ALL_FEATURES = { storeBuilder: true, selfDelivery: true, tallabyPayEarnings: true };
const resolvedAll = resolveSidebar(SIDEBAR_CONFIG, { storeId: STORE, features: ALL_FEATURES });
const groupItems = (key: string, entries = resolvedAll) =>
  (entries.find((e) => e.kind === "group" && e.key === key) as ResolvedGroup | undefined)?.items.map((i) => i.href) ?? [];

describe("SIDEBAR_CONFIG", () => {
  it("only links to routes that exist in DASHBOARD_ROUTES (command palette + header)", () => {
    const routeHrefs = new Set(DASHBOARD_ROUTES.map((r) => r.href));
    for (const link of allLinks(SIDEBAR_CONFIG).filter((l) => l.status === "live")) {
      expect(routeHrefs.has(link.href), link.href).toBe(true);
    }
  });

  it("has a nav label in both languages for every group and link", () => {
    const keys = [
      ...SIDEBAR_CONFIG.flatMap((e) => (e.kind === "divider" ? (e.label ? [e.label] : []) : [e.key])),
      ...allLinks(SIDEBAR_CONFIG).map((l) => l.key),
    ];
    for (const key of keys) {
      expect((en.nav as Record<string, string>)[key], `en nav.${key}`).toBeTruthy();
      expect((ar.nav as Record<string, string>)[key], `ar nav.${key}`).toBeTruthy();
    }
  });

  it("keeps the approved order: the store block, then the account block (owner, 2026-12-13, F-145)", () => {
    expect(topLevel(SIDEBAR_CONFIG)).toEqual([
      "dashboard",
      "ordersGroup",
      "products",
      "customersGroup",
      "marketing",
      "insights",
      "websiteContent",
      "apps",
      "settingsGroup",
      "|",
      "wallet",
      "planUsage",
      "earn",
      "help",
      "roadmap",
    ]);
  });

  it("lists each section's pages in the approved order", () => {
    // Orders and Customers live under their store (F-145d).
    expect(groupItems("ordersGroup")).toEqual([`${S}/orders`, `${S}/orders/missed`, `${S}/orders/pending-carts`, `${S}/orders/delivery`, `${S}/orders/riders`]);
    expect(groupItems("products")).toEqual([P, `${P}/categories`, `${P}/brands`, `${P}/inventory`]);
    // Reviews, subscribers, coupons, marketing and reports followed in F-145d part 2; statements stay account-wide.
    expect(groupItems("customersGroup")).toEqual([`${S}/customers`, `${S}/reviews`, `${S}/subscribers`]);
    expect(groupItems("marketing")).toEqual([`${S}/coupons`, `${S}/marketing/discounts`, `${S}/offers`, `${S}/marketing/emails`, `${S}/marketing/catalog`]);
    expect(groupItems("insights")).toEqual([`${S}/insights/reports`, `${S}/insights/visits`, "/financial", `${S}/earnings`]);
    expect(groupItems("websiteContent")).toEqual([
      `${S}/website`,
      `${S}/editor`,
      `${S}/website/templates`,
      `${S}/website/design`,
      `${S}/website/pages`,
      `${S}/website/blog`,
      `${S}/website/forms`,
      `${S}/website/media`,
    ]);
  });

  it("points Offers at the Offers page (F-145f)", () => {
    const marketing = resolvedAll.find((e) => e.kind === "group" && e.key === "marketing") as ResolvedGroup;
    expect(marketing.items.find((i) => i.key === "offers")?.href).toBe(`${S}/offers`);
    expect(findActiveHref(resolvedAll, `${S}/offers`)).toBe(`${S}/offers`);
    // The offer apps' own pages light the App Center; their header links back to Offers.
    for (const slug of ["cross-sell", "downsell", "sales-popup"]) {
      expect(findActiveHref(resolvedAll, `${S}/apps/${slug}/settings`), slug).toBe(`${S}/apps`);
    }
  });

  it("moves the set-once pages out of the menu (they live in the Store settings hub)", () => {
    const hrefs = allLinks(resolvedAll).map((l) => l.href);
    for (const gone of [
      `${S}/website/domain`,
      `${S}/website/seo`,
      `${S}/website/social`,
      `${S}/shipping`,
      `${S}/shipping#free-shipping`,
      `${S}/tracking/pixels`,
      `${S}/tracking/google-analytics`,
      `${S}/tracking/search-console`,
      `${S}/website/blog/categories`,
      "/wallet/transactions",
      "/settings/fulfillment",
    ]) {
      expect(hrefs, gone).not.toContain(gone);
    }
  });

  it("keeps every other page reachable", () => {
    const hrefs = allLinks(resolveSidebar(SIDEBAR_CONFIG, { storeId: STORE, features: {} })).map((l) => l.href);
    for (const href of ["/", `${S}/orders`, `${S}/orders/delivery`, `${S}/customers`, P, `${P}/categories`, `${P}/brands`, `${S}/reviews`, `${S}/coupons`, `${S}/subscribers`, `${S}/marketing/emails`, `${S}/marketing/catalog`, `${S}/insights/reports`, "/financial", `${S}/insights/visits`, "/wallet", "/settings/plan", "/help", "/earn", "/roadmap"]) {
      expect(hrefs, href).toContain(href);
    }
  });

  it("puts every page in the sidebar except the ones that open from another page", () => {
    const linked = new Set(allLinks(SIDEBAR_CONFIG).map((l) => l.href));
    // Paid ads (F-65a), My stores (store switcher), Add product (All products), Transactions (the
    // wallet page), Blog categories (the blog page), the free-shipping section, and the set-once pages
    // that moved into the Store settings hub (F-145).
    const hidden = new Set([
      "/marketing",
      "/stores",
      "/stores/[storeId]/products/add",
      "/wallet/transactions",
      "/stores/[storeId]/website/blog/categories",
      "/stores/[storeId]/shipping",
      "/stores/[storeId]/shipping#free-shipping",
      "/stores/[storeId]/website/domain",
      "/stores/[storeId]/website/seo",
      "/stores/[storeId]/website/social",
      "/stores/[storeId]/tracking/pixels",
      "/stores/[storeId]/tracking/google-analytics",
      "/stores/[storeId]/tracking/search-console",
      "/stores/[storeId]/apps/downsell",
      "/stores/[storeId]/apps/cross-sell",
      "/stores/[storeId]/apps/sales-popup",
    ]);
    const settingsPages = (href: string) => href.startsWith("/stores/[storeId]/settings/");
    for (const route of DASHBOARD_ROUTES) {
      if (hidden.has(route.href) || settingsPages(route.href)) continue;
      expect(linked.has(route.href), route.href).toBe(true);
    }
  });

  it("links each page exactly once", () => {
    const hrefs = allLinks(SIDEBAR_CONFIG).map((l) => l.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("shows Riders only while the selected store ships its orders itself (owner, 2026-11-27)", () => {
    const orders = (features: { selfDelivery?: boolean }) => groupItems("ordersGroup", resolveSidebar(SIDEBAR_CONFIG, { storeId: STORE, features }));
    expect(orders({ selfDelivery: true })).toContain(`${S}/orders/riders`);
    expect(orders({ selfDelivery: false })).not.toContain(`${S}/orders/riders`);
    expect(orders({})).toContain(`${S}/orders/delivery`);
    expect(resolveDashboardRoute(`${S}/orders/riders`).title).toBe("riders");
    // The command palette hides it under the same flag (B8).
    expect(COMMAND_PALETTE_ROUTES.find((route) => route.href === "/stores/[storeId]/orders/riders")?.feature).toBe("selfDelivery");
  });

  it("shows Tallaby Pay earnings in Insights only for a store with Tallaby Pay on", () => {
    const insights = (features: { tallabyPayEarnings?: boolean }) => groupItems("insights", resolveSidebar(SIDEBAR_CONFIG, { storeId: STORE, features }));
    expect(insights({ tallabyPayEarnings: true })).toContain(`${S}/earnings`);
    expect(insights({})).toEqual([`${S}/insights/reports`, `${S}/insights/visits`, "/financial"]);
  });

  it("files each page under the same section in the sidebar and the header", () => {
    for (const group of SIDEBAR_CONFIG) {
      if (group.kind !== "group") continue;
      for (const href of [...(group.href ? [group.href] : []), ...group.items.map((i) => i.href)]) {
        const route = DASHBOARD_ROUTES.find((r) => r.href === href);
        expect(route?.parent, href).toBe(group.key);
      }
    }
  });

  it("names each overview page, listed once as the group's first item (owner, 2026-11-27)", () => {
    const group = (key: string) => SIDEBAR_CONFIG.find((e) => e.kind === "group" && e.key === key) as AnyGroup;
    const landing: Record<string, [string, string]> = {
      products: ["/stores/[storeId]/products", "manageProducts"],
      ordersGroup: ["/stores/[storeId]/orders", "allOrders"],
      websiteContent: ["/stores/[storeId]/website", "websiteOverview"],
    };
    for (const [key, [href, overviewKey]] of Object.entries(landing)) {
      expect(group(key), key).toMatchObject({ href, overviewKey });
      expect(group(key).items.map((i) => i.href), key).not.toContain(href);
    }
    for (const key of ["customersGroup", "marketing", "insights"]) {
      expect(group(key).href, key).toBeUndefined();
    }
  });

  it("hides the Online store section without the store-builder flag", () => {
    const keys = (storeBuilder: boolean) => topLevel(resolveSidebar(SIDEBAR_CONFIG, { storeId: STORE, features: { storeBuilder } }));
    expect(keys(false)).not.toContain("websiteContent");
    expect(keys(true)).toContain("websiteContent");
  });

  it("keeps only account-wide pages for a seller with no store", () => {
    const entries = resolveSidebar(SIDEBAR_CONFIG, { storeId: null, features: { storeBuilder: true } });
    expect(topLevel(entries)).toEqual([
      "dashboard",
      "ordersGroup",
      "products",
      // Customers and Marketing are all store pages since F-145d: nothing to list without a store.
      "insights",
      "|",
      "wallet",
      "planUsage",
      "earn",
      "help",
      "roadmap",
    ]);
    expect(groupItems("products", entries)).toEqual(["/products"]);
    // With no store, Orders keeps its landing page (/orders sends the seller to My stores).
    expect(groupItems("ordersGroup", entries)).toEqual(["/orders"]);
    expect(groupItems("insights", entries)).toEqual(["/financial"]);
  });

  it("badges only what needs acting on: orders to prepare (amber), deliveries and new form entries (grey)", () => {
    const counted = SIDEBAR_CONFIG.flatMap((e) => {
      if (e.kind === "divider") return [];
      const own = e.countKey ? [e.countKey] : [];
      return e.kind === "group" ? [...own, ...e.items.flatMap((i) => (i.countKey ? [i.countKey] : []))] : own;
    });
    expect(counted.sort()).toEqual(["forms", "orders", "shipping"]);
  });

  it("marks the wallet item and opens the public roadmap in a new tab", () => {
    const link = (key: string) => resolvedAll.find((e): e is ResolvedLink => e.kind === "link" && e.key === key);
    expect(link("wallet")).toMatchObject({ href: "/wallet", slot: "wallet" });
    expect(link("roadmap")).toMatchObject({ href: "/roadmap", newTab: true });
    expect(link("help")).not.toHaveProperty("newTab");
  });

  it("uses the approved names in both languages (docs/dashboard-ux-map.md §5.2)", () => {
    expect(en.nav).toMatchObject({
      dashboard: "Home",
      reviews: "Reviews & questions",
      designSystem: "Brand & style",
      websiteContent: "Online store",
      settingsGroup: "Store settings",
      customersGroup: "Customers",
      storeAnalytics: "Store visits",
    });
    expect(ar.nav).toMatchObject({
      dashboard: "الرئيسية",
      reviews: "التقييمات والأسئلة",
      designSystem: "الهوية والألوان",
      websiteContent: "المتجر الإلكتروني",
      settingsGroup: "إعدادات المتجر",
      customersGroup: "العملاء",
    });
  });
});

describe("hidden pages (F-65)", () => {
  it("keeps paid ads out of the sidebar and the palette, with its header title", () => {
    const hrefs = allLinks(resolvedAll).map((l) => l.href);
    expect(hrefs).not.toContain("/marketing");
    expect(resolveDashboardRoute("/marketing").title).toBe("campaigns");
    expect(COMMAND_PALETTE_ROUTES.map((r) => r.href)).not.toContain("/marketing");
    expect(findActiveHref(resolvedAll, "/marketing")).toBeNull();
    expect(findActiveHref(resolvedAll, `${S}/marketing/emails`)).toBe(`${S}/marketing/emails`);
  });

  it("removes campaign tracking from the routes", () => {
    expect(DASHBOARD_ROUTES.some((r) => r.href === "/reports/campaigns")).toBe(false);
    expect(resolveDashboardRoute(`${S}/insights/reports`).title).toBe("reports");
    expect(resolveDashboardRoute(`${S}/insights/visits`).title).toBe("storeAnalytics");
  });

  it("files the hidden app pages under Marketing in the header, and Sales pop-up is no store setting", () => {
    expect(resolveDashboardRoute(`${S}/apps/downsell/settings`)).toMatchObject({ title: "downsell", parent: "marketing" });
    expect(resolveDashboardRoute(`${S}/apps/sales-popup`)).toMatchObject({ title: "salesPopup", parent: "marketing" });
    expect(DASHBOARD_ROUTES.some((r) => r.href === "/stores/[storeId]/settings/sales-popup")).toBe(false);
  });
});

describe("resolveSidebar", () => {
  it("fills the selected store into store-scoped links", () => {
    const resolved = resolveSidebar(
      [{ kind: "link", key: "general", href: "/stores/[storeId]/settings", status: "live" }],
      { storeId: STORE, features: {} },
    );
    expect(resolved).toEqual([expect.objectContaining({ href: `/stores/${STORE}/settings` })]);
  });

  it("drops store-scoped links when there is no store", () => {
    const resolved = resolveSidebar(
      [{ kind: "link", key: "general", href: "/stores/[storeId]/settings", status: "live" }],
      { storeId: null, features: {} },
    );
    expect(resolved).toEqual([]);
  });

  it("hides planned items and keeps soon items as disabled", () => {
    const resolved = resolveSidebar(
      [
        {
          kind: "group",
          key: "storeSettings",
          icon: undefined as never,
          items: [
            { key: "general", href: "/a", status: "planned" },
            { key: "paymentMethods", href: "/b", status: "soon" },
          ],
        },
      ],
      { storeId: STORE, features: {} },
    );
    expect(resolved).toEqual([
      expect.objectContaining({ kind: "group", items: [expect.objectContaining({ href: "/b", disabled: true })] }),
    ]);
  });

  it("never starts, ends or doubles up with a divider", () => {
    const resolved = resolveSidebar(
      [
        { kind: "divider" },
        { kind: "link", key: "dashboard", href: "/", status: "live" },
        { kind: "divider" },
        { kind: "link", key: "apps", href: "/stores/[storeId]/apps", status: "live" },
        { kind: "divider" },
        { kind: "link", key: "help", href: "/help", status: "live" },
        { kind: "divider" },
      ],
      { storeId: null, features: {} },
    );
    expect(topLevel(resolved)).toEqual(["dashboard", "|", "help"]);
  });

  it("drops groups that end up empty", () => {
    const resolved = resolveSidebar(
      [{ kind: "group", key: "websiteContent", icon: undefined as never, items: [{ key: "templates", href: "/t", status: "planned" }] }],
      { storeId: STORE, features: {} },
    );
    expect(resolved).toEqual([]);
  });

  it("lists each group's landing page as its first item, and points the group at its first enabled item", () => {
    const group = (key: string) => resolvedAll.find((e) => e.kind === "group" && e.key === key) as ResolvedGroup;
    const landing: Record<string, [string, string]> = {
      products: [P, "manageProducts"],
      ordersGroup: [`${S}/orders`, "allOrders"],
      websiteContent: [`${S}/website`, "websiteOverview"],
    };
    for (const [key, [href, itemKey]] of Object.entries(landing)) {
      expect(group(key).items[0], key).toEqual({ kind: "link", key: itemKey, href, disabled: false, exact: true });
      expect(group(key).href, key).toBe(href);
      expect(group(key).items.filter((i) => i.href === href), key).toHaveLength(1);
    }
    // Only Orders carries a number on its label (the to-do count).
    expect(group("ordersGroup")).toMatchObject({ countKey: "orders" });
    expect(group("products").countKey).toBeUndefined();
    expect(group("customersGroup")).toMatchObject({ href: `${S}/customers`, countKey: undefined });
    expect(group("marketing")).toMatchObject({ href: `${S}/coupons` });
    expect(group("insights")).toMatchObject({ href: `${S}/insights/reports` });
  });

  it("hides a store-scoped landing item with no store, and points the group at its first enabled item", () => {
    const config: NavEntry[] = [
      {
        kind: "group",
        key: "settingsGroup",
        icon: undefined as never,
        href: "/stores/[storeId]/settings",
        overviewKey: "general",
        exact: true,
        items: [
          { key: "paymentMethods", href: "/soon", status: "soon" },
          { key: "help", href: "/help", status: "live" },
        ],
      },
    ];
    const [noStore] = resolveSidebar(config, { storeId: null, features: {} }) as ResolvedGroup[];
    expect(noStore?.href).toBe("/help");
    expect(noStore?.items.map((i) => i.href)).toEqual(["/soon", "/help"]);
    const [withStore] = resolveSidebar(config, { storeId: STORE, features: {} }) as ResolvedGroup[];
    expect(withStore?.href).toBe(`/stores/${STORE}/settings`);
    expect(withStore?.items[0]).toMatchObject({ key: "general", href: `/stores/${STORE}/settings`, exact: true });
    expect(withStore?.items.map((i) => i.href)).toEqual([`/stores/${STORE}/settings`, "/soon", "/help"]);
  });

  it("shows feature-gated items only when the feature is on", () => {
    const config: NavEntry[] = [{ kind: "link", key: "websiteBuilder", href: "/e", status: "live", feature: "storeBuilder" }];
    expect(resolveSidebar(config, { storeId: STORE, features: {} })).toEqual([]);
    expect(resolveSidebar(config, { storeId: STORE, features: { storeBuilder: true } })).toHaveLength(1);
  });
});

describe("isActiveHref", () => {
  it("matches the exact page or a sub-page", () => {
    expect(isActiveHref("/orders", "/orders")).toBe(true);
    expect(isActiveHref("/orders/123", "/orders")).toBe(true);
    expect(isActiveHref("/ordersx", "/orders")).toBe(false);
  });

  it("matches home only exactly", () => {
    expect(isActiveHref("/", "/")).toBe(true);
    expect(isActiveHref("/orders", "/")).toBe(false);
  });

  it("does not light up a parent for a sibling route that has its own link", () => {
    expect(isActiveHref(`${P}/add`, P, { exact: true })).toBe(false);
  });
});

describe("findActiveHref", () => {
  const active = (pathname: string) => findActiveHref(resolvedAll, pathname);
  const groupsOf = (pathname: string) => {
    const href = active(pathname);
    return resolvedAll.filter((e): e is ResolvedGroup => e.kind === "group" && isGroupActive(e, href)).map((g) => g.key);
  };

  it("picks the most specific link, so one group opens", () => {
    expect(active(`${S}/orders/delivery`)).toBe(`${S}/orders/delivery`);
    expect(groupsOf(`${S}/orders/delivery`)).toEqual(["ordersGroup"]);
    expect(active(`${S}/orders`)).toBe(`${S}/orders`);
    expect(active(`${S}/orders/riders`)).toBe(`${S}/orders/riders`);
    expect(active(`${S}/customers`)).toBe(`${S}/customers`);
    expect(groupsOf(`${S}/customers`)).toEqual(["customersGroup"]);
    expect(groupsOf(`${S}/reviews`)).toEqual(["customersGroup"]);
    expect(groupsOf(`${S}/insights/visits`)).toEqual(["insights"]);
    expect(active("/settings/plan")).toBe("/settings/plan");
    expect(active(`${S}/settings/payments`)).toBe(`${S}/settings`);
  });

  it("lights Blog on blog posts and on Blog categories", () => {
    expect(active(`${S}/website/blog/new`)).toBe(`${S}/website/blog`);
    expect(active(`${S}/website/blog/categories`)).toBe(`${S}/website/blog`);
    expect(groupsOf(`${S}/website/blog/categories`)).toEqual(["websiteContent"]);
  });

  it("lights Wallet on its transactions page", () => {
    expect(active("/wallet/transactions")).toBe("/wallet");
  });

  it("lights no link for pages that live in another menu", () => {
    expect(active("/stores")).toBeNull();
    expect(active(`${P}/abc/edit`)).toBeNull();
    expect(active(`${P}/add`)).toBeNull();
  });

  it("lights only Categories or Brands on its page, not All products", () => {
    expect(active(`${P}/categories`)).toBe(`${P}/categories`);
    expect(active(`${P}/brands`)).toBe(`${P}/brands`);
    expect(active(P)).toBe(P);
  });
});

describe("resolveDashboardRoute", () => {
  it("resolves store-scoped routes by pattern", () => {
    const storeRoute = DASHBOARD_ROUTES.find((r) => r.href.includes("[storeId]"));
    if (!storeRoute) return;
    expect(resolveDashboardRoute(storeRoute.href.replace("[storeId]", STORE)).title).toBe(storeRoute.title);
  });

  it("still resolves existing pages", () => {
    expect(resolveDashboardRoute(`${S}/orders`).title).toBe("orders");
    expect(resolveDashboardRoute(`${S}/customers`).title).toBe("customers");
    expect(resolveDashboardRoute(`${S}/orders/riders`).title).toBe("riders");
    expect(resolveDashboardRoute("/financial").title).toBe("accountStatements");
    expect(resolveDashboardRoute("/wallet/transactions").title).toBe("transactions");
  });

  it("hides the fulfillment page while Tallaby offers no fulfillment services", () => {
    expect(DASHBOARD_ROUTES.some((r) => r.href === "/settings/fulfillment")).toBe(false);
  });
});

describe("Products under their store (F-87c slice 2)", () => {
  it("titles the store's Products pages and links the header back to that store's list", () => {
    expect(resolveDashboardRoute(P)).toMatchObject({ title: "manageProducts", parentHref: P });
    expect(resolveDashboardRoute(`${P}/add`)).toMatchObject({ title: "addProducts", parentHref: P });
    expect(resolveDashboardRoute(`${P}/inventory`)).toMatchObject({ title: "inventory", parentHref: P });
    expect(resolveDashboardRoute(`${P}/abc/edit`)).toMatchObject({ title: "editProduct", parentHref: P });
    expect(resolveDashboardRoute("/products")).toMatchObject({ title: "manageProducts", parentHref: "/products" });
  });

  it("keeps the Products pages in the command palette, filled with the selected store", () => {
    const products = COMMAND_PALETTE_ROUTES.filter((r) => r.href.startsWith("/stores/[storeId]/products"));
    expect(products.map((r) => fillStoreHref(r.href, STORE))).toEqual([P, `${P}/add`, `${P}/categories`, `${P}/brands`, `${P}/inventory`]);
    expect(products.map((r) => fillStoreHref(r.href, null))).toEqual([null, null, null, null, null]);
    expect(COMMAND_PALETTE_ROUTES.some((r) => r.href.startsWith("/stores/[storeId]/settings"))).toBe(false);
  });

  it("lists the Offers page in the command palette, under Marketing (F-145f)", () => {
    const offers = COMMAND_PALETTE_ROUTES.find((r) => r.href === "/stores/[storeId]/offers");
    expect(offers).toMatchObject({ title: "offers", parent: "marketing" });
    expect(fillStoreHref(offers!.href, STORE)).toBe(`${S}/offers`);
    expect(resolveDashboardRoute(`${S}/offers`)).toMatchObject({ title: "offers", parent: "marketing" });
  });

  it("keeps the Products label for a seller with no store (the old list), without the store-only items", () => {
    const entries = resolveSidebar(SIDEBAR_CONFIG, { storeId: null, features: {} });
    const products = entries.find((e) => e.kind === "group" && e.key === "products") as ResolvedGroup;
    expect(products.href).toBe("/products");
    expect(products.items.map((i) => i.href)).toEqual(["/products"]);
    expect(products.items[0]).toMatchObject({ key: "manageProducts", exact: true });
  });
});
