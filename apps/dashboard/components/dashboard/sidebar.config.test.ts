import { describe, expect, it } from "vitest";
import { permissionsFor } from "@workspace/lib/staff";
import { LayoutDashboard } from "lucide-react";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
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

const ALL_FEATURES = { storeBuilder: true, selfDelivery: true, tallabyPayEarnings: true, talent: true };
const resolvedAll = resolveSidebar(SIDEBAR_CONFIG, { storeId: STORE, features: ALL_FEATURES });
const groupItems = (key: string, entries = resolvedAll) =>
  (entries.find((e) => e.kind === "group" && e.key === key) as ResolvedGroup | undefined)?.items.map((i) => i.href) ?? [];

describe("SIDEBAR_CONFIG", () => {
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
      "domain",
      "apps",
      "settingsGroup",
      "|",
      "wallet",
      "planUsage",
      "earn",
      "freelancers",
      "help",
      "roadmap",
    ]);
  });

  it("marks Freelancers as New and nothing else", () => {
    const flagged = allLinks(resolvedAll).filter((l) => (l as ResolvedLink).badge === "new");
    expect(flagged.map((l) => l.key)).toEqual(["freelancers"]);
  });

  it("names the plan beside the paid reports only while the owner's plan lacks them, for staff too (F-204)", () => {
    const pills = (ctx: Partial<Parameters<typeof resolveSidebar>[1]>) =>
      allLinks(resolveSidebar(SIDEBAR_CONFIG, { storeId: STORE, features: ALL_FEATURES, ...ctx })).flatMap((l) => ((l as ResolvedLink).planBadge ? [[l.key, (l as ResolvedLink).planBadge]] : []));
    const both = [["reportProducts", "basic"], ["reportChannels", "basic"]];
    expect(pills({})).toEqual([]);
    expect(pills({ lockedFeatures: ["advancedReports"] })).toEqual(both);
    expect(pills({ lockedFeatures: ["advancedReports"], staff: { permissions: ["reports.view"] } })).toEqual(both);
    expect(pills({ lockedFeatures: ["advancedReports"], staff: { permissions: ["orders.view"] } })).toEqual([]);
  });

  it("lists Freelancers only once it is open (F-189)", () => {
    const listed = resolveSidebar(SIDEBAR_CONFIG, { storeId: null, features: { ...ALL_FEATURES, talent: false } });
    expect(allLinks(listed).map((l) => l.href)).not.toContain("/freelancers");
  });

  it("has the New label in both languages", () => {
    expect(en.nav.badgeNew).toBe("New");
    expect(ar.nav.badgeNew).toBe("جديد");
  });

  it("lists each section's pages in the approved order", () => {
    // Orders and Customers live under their store (F-145d).
    expect(groupItems("ordersGroup")).toEqual([`${S}/orders`, `${S}/orders/missed`, `${S}/orders/pending-carts`, `${S}/orders/delivery`, `${S}/orders/riders`]);
    expect(groupItems("products")).toEqual([P, `${P}/categories`, `${P}/brands`, `${P}/inventory`]);
    // Reviews, subscribers, coupons, marketing and reports followed in F-145d part 2; statements were merged into Reports (2026-12-14).
    expect(groupItems("customersGroup")).toEqual([`${S}/customers`, `${S}/reviews`, `${S}/subscribers`]);
    expect(groupItems("marketing")).toEqual([`${S}/marketing/tools`, `${S}/coupons`, `${S}/marketing/emails`, `${S}/marketing/affiliates`, `${S}/marketing/tracking`]);
    expect(groupItems("insights")).toEqual([`${S}/reports`, `${S}/reports/statistics`, `${S}/reports/products`, `${S}/reports/channels`, `${S}/reports/expenses`, `${S}/earnings`]);
    expect(groupItems("websiteContent")).toEqual([
      `${S}/website`,
      `${S}/website/templates`,
      `${S}/website/design`,
      `${S}/website/pages`,
      `${S}/website/blog`,
      `${S}/website/forms`,
      `${S}/website/media`,
    ]);
  });

  it("keeps Marketing tools and Tracking lit on their tools' own pages (F-193)", () => {
    for (const [path, active] of [
      ["marketing/tools", "marketing/tools"],
      ["marketing/tools/cross-sell", "marketing/tools"],
      ["marketing/tracking/meta-pixel", "marketing/tracking"],
    ] as const) {
      expect(findActiveHref(resolvedAll, `${S}/${path}`), path).toBe(`${S}/${active}`);
    }
    // Hidden with no store, like every store page.
    const noStore = resolveSidebar(SIDEBAR_CONFIG, { storeId: null, features: ALL_FEATURES });
    expect(allLinks(noStore).some((l) => l.key === "marketingTools" || l.key === "tracking")).toBe(false);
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
    const hrefs = allLinks(resolveSidebar(SIDEBAR_CONFIG, { storeId: STORE, features: { talent: true } })).map((l) => l.href);
    for (const href of ["/", `${S}/orders`, `${S}/orders/delivery`, `${S}/customers`, P, `${P}/categories`, `${P}/brands`, `${S}/reviews`, `${S}/coupons`, `${S}/subscribers`, `${S}/marketing/emails`, `${S}/reports`, `${S}/reports/statistics`, "/wallet", "/help", "/earn", "/freelancers", "/roadmap"]) {
      expect(hrefs, href).toContain(href);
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
  });

  it("shows Tallaby Pay earnings in Insights only for a store with Tallaby Pay on", () => {
    const insights = (features: { tallabyPayEarnings?: boolean }) => groupItems("insights", resolveSidebar(SIDEBAR_CONFIG, { storeId: STORE, features }));
    expect(insights({ tallabyPayEarnings: true })).toContain(`${S}/earnings`);
    expect(insights({})).not.toContain(`${S}/earnings`);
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
    const entries = resolveSidebar(SIDEBAR_CONFIG, { storeId: null, features: { storeBuilder: true, talent: true } });
    expect(topLevel(entries)).toEqual([
      "dashboard",
      "ordersGroup",
      "products",
      // Customers, Marketing and Reports are all store pages (F-145d; statements merged into Reports, 2026-12-14): nothing to list without a store.
      "|",
      "wallet",
      "planUsage",
      "earn",
      "freelancers",
      "help",
      "roadmap",
    ]);
    expect(groupItems("products", entries)).toEqual(["/products"]);
    // With no store, Orders keeps its landing page (/orders sends the seller to My stores).
    expect(groupItems("ordersGroup", entries)).toEqual(["/orders"]);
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
      insights: "Reports",
      reports: "Overview",
      storeAnalytics: "Statistics",
      domain: "Domain",
    });
    expect(ar.nav).toMatchObject({
      dashboard: "الرئيسية",
      reviews: "التقييمات والأسئلة",
      designSystem: "الهوية والألوان",
      websiteContent: "المتجر الإلكتروني",
      settingsGroup: "إعدادات المتجر",
      customersGroup: "العملاء",
      insights: "التقارير",
      reports: "نظرة عامة",
      storeAnalytics: "الإحصائيات",
      domain: "الدومين",
    });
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
    expect(group("marketing")).toMatchObject({ href: `${S}/marketing/tools` });
    expect(group("insights")).toMatchObject({ href: `${S}/reports` });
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
    expect(groupsOf(`${S}/reports/statistics`)).toEqual(["insights"]);
    // With a store, Plan is in the Store settings menu (F-191).
    expect(active("/settings/plan")).toBeNull();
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

describe("Products under their store (F-87c slice 2)", () => {
  it("keeps the Products label for a seller with no store (the old list), without the store-only items", () => {
    const entries = resolveSidebar(SIDEBAR_CONFIG, { storeId: null, features: {} });
    const products = entries.find((e) => e.kind === "group" && e.key === "products") as ResolvedGroup;
    expect(products.href).toBe("/products");
    expect(products.items.map((i) => i.href)).toEqual(["/products"]);
    expect(products.items[0]).toMatchObject({ key: "manageProducts", exact: true });
  });
});

describe("resolveSidebar in a store shared with the user (F-09c)", () => {
  const SHARED = "99999999-9999-4999-8999-999999999999";
  const allOn = { storeBuilder: true, tallabyPayEarnings: true, selfDelivery: true, talent: true };
  const hrefs = (entries: ReturnType<typeof resolveSidebar>) =>
    entries.flatMap((e) => (e.kind === "link" ? [e.href] : e.kind === "group" ? e.items.map((i) => i.href) : []));

  it("shows only the shared store's page to a role with no opened area: every link is owner-only until it is tagged", () => {
    const entries = resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn, staff: { permissions: [] } });
    expect(hrefs(entries)).toEqual([`/stores/${SHARED}/team-access`]);
    expect(entries.some((e) => e.kind === "divider")).toBe(false);
  });

  it("opens the Website group to the website role, Media alone to the products role (F-09d)", () => {
    const website = hrefs(resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn, staff: { permissions: ["website.manage", "website.publish", "media.view", "products.lookup"] } }));
    expect(website).toEqual([
      `/stores/${SHARED}/team-access`,
      `/stores/${SHARED}/website`,
      `/stores/${SHARED}/website/templates`,
      `/stores/${SHARED}/website/design`,
      `/stores/${SHARED}/website/pages`,
      `/stores/${SHARED}/website/blog`,
      `/stores/${SHARED}/website/forms`,
      `/stores/${SHARED}/website/media`,
    ]);
    const products = hrefs(resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn, staff: { permissions: ["products.view", "products.add", "products.edit", "products.delete", "media.view"] } }));
    expect(products.filter((href) => href.includes("/website") || href.endsWith("/editor"))).toEqual([`/stores/${SHARED}/website/media`]);
    // The orders role sees nothing of the website; nobody sees it while the owner is outside the builder rollout.
    const orders = hrefs(resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn, staff: { permissions: ["orders.view", "customers.view"] } }));
    expect(orders.some((href) => href.includes("/website") || href.endsWith("/editor"))).toBe(false);
    const off = hrefs(resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: { storeBuilder: false }, staff: { permissions: ["website.manage", "media.view"] } }));
    expect(off.some((href) => href.includes("/website") || href.endsWith("/editor"))).toBe(false);
  });

  it("opens Orders and Customers to the orders role, without riders (F-09d)", () => {
    const entries = resolveSidebar(SIDEBAR_CONFIG, {
      storeId: SHARED,
      features: allOn,
      staff: { permissions: permissionsFor("orders") },
    });
    expect(hrefs(entries)).toEqual([
      `/stores/${SHARED}/team-access`,
      `/stores/${SHARED}/orders`,
      `/stores/${SHARED}/orders/missed`,
      `/stores/${SHARED}/orders/pending-carts`,
      `/stores/${SHARED}/orders/delivery`,
      `/stores/${SHARED}/customers`,
    ]);
  });

  it("shows a media buyer Marketing with tracking, Reports and Media, and nothing else of the store (F-196)", () => {
    const all = hrefs(resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn, staff: { permissions: permissionsFor("media_buyer") } }));
    expect(all).toContain(`/stores/${SHARED}/marketing/tools`);
    expect(all).toContain(`/stores/${SHARED}/marketing/tracking`);
    expect(all).toContain(`/stores/${SHARED}/website/media`);
    expect(all.some((href) => /^\/stores\/[^/]+\/(orders|products|customers|apps)(\/|$)/.test(href))).toBe(false);
  });

  it("follows one person's own switches (F-196)", () => {
    const only = (...switches: string[]) => hrefs(resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn, staff: { permissions: permissionsFor("manager", switches) } }));
    expect(only("tracking.manage")).toEqual([`/stores/${SHARED}/team-access`, `/stores/${SHARED}/marketing/tracking`]);
    expect(only("integrations.manage")).toEqual([`/stores/${SHARED}/team-access`, `/stores/${SHARED}/apps`]);
  });

  it("hides Orders and Customers from the products and website roles (F-09d)", () => {
    for (const permissions of [["products.view", "products.add", "products.edit", "products.delete", "media.view"], ["website.manage", "website.publish", "media.view", "products.lookup"]] as const) {
      const all = hrefs(resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn, staff: { permissions } }));
      expect(all.some((href) => href.includes("/orders") || href.endsWith("/customers"))).toBe(false);
    }
  });

  it("opens Products, its pages and Reviews to the products role only (F-09d)", () => {
    const products = hrefs(resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn, staff: { permissions: ["products.view", "products.add", "products.edit", "products.delete", "media.view"] } }));
    expect(products).toEqual([
      `/stores/${SHARED}/team-access`,
      `/stores/${SHARED}/products`,
      `/stores/${SHARED}/products/categories`,
      `/stores/${SHARED}/products/brands`,
      `/stores/${SHARED}/products/inventory`,
      `/stores/${SHARED}/reviews`,
      // media.view (F-09d): the media library, nothing else of the website.
      `/stores/${SHARED}/website/media`,
    ]);
    // products.view alone (the orders and website roles) opens no Products page: they have no read-only mode.
    const viewOnly = hrefs(resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn, staff: { permissions: ["website.manage", "website.publish", "media.view", "products.lookup"] } }));
    expect(viewOnly.some((href) => href.includes("/products") || href.endsWith("/reviews"))).toBe(false);
  });

  it("never shows wallet, plan, earnings, affiliate, riders or the account block to a manager (F-09d)", () => {
    const entries = resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn, staff: { permissions: permissionsFor("manager") } });
    const all = hrefs(entries);
    for (const ownerOnly of ["/wallet", "/settings/plan", "/earn", "/freelancers", "/help", "/roadmap", `/stores/${SHARED}/earnings`, `/stores/${SHARED}/reports/expenses`, `/stores/${SHARED}/orders/riders`]) {
      expect(all).not.toContain(ownerOnly);
    }
    expect(entries.some((e) => e.kind === "divider")).toBe(false);
  });

  it("opens marketing, reports, the App Center and Store settings to the manager only (F-09d)", () => {
    const manager = hrefs(resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn, staff: { permissions: permissionsFor("manager") } }));
    const opened = [
      `/stores/${SHARED}/subscribers`,
      `/stores/${SHARED}/coupons`,
      `/stores/${SHARED}/marketing/tools`,
      `/stores/${SHARED}/marketing/emails`,
      `/stores/${SHARED}/marketing/tracking`,
      `/stores/${SHARED}/reports`,
      `/stores/${SHARED}/reports/statistics`,
      `/stores/${SHARED}/reports/products`,
      `/stores/${SHARED}/reports/channels`,
      `/stores/${SHARED}/apps`,
      `/stores/${SHARED}/settings`,
    ];
    for (const href of opened) expect(manager).toContain(href);
    for (const role of ["orders", "products", "website"] as const) {
      const all = hrefs(resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn, staff: { permissions: permissionsFor(role) } }));
      for (const href of opened) expect(all).not.toContain(href);
    }
  });

  it("shows a tagged link only to a role with its permission", () => {
    const config: NavEntry[] = [
      { kind: "link", key: "dashboard", href: "/", status: "live" },
      { kind: "group", key: "ordersGroup", icon: LayoutDashboard, href: "/stores/[storeId]/orders", staff: "orders.view", items: [
        { key: "missedOrders", href: "/stores/[storeId]/orders/missed", status: "live", staff: "orders.manage" },
        { key: "riders", href: "/stores/[storeId]/orders/riders", status: "live" },
      ] },
      { kind: "link", key: "help", href: "/help", status: "live", staff: "member" },
    ];
    const orders = resolveSidebar(config, { storeId: SHARED, features: {}, staff: { permissions: ["orders.view", "orders.manage"] } });
    expect(hrefs(orders)).toEqual([`/stores/${SHARED}/team-access`, `/stores/${SHARED}/orders`, `/stores/${SHARED}/orders/missed`, "/help"]);
    const products = resolveSidebar(config, { storeId: SHARED, features: {}, staff: { permissions: ["products.view"] } });
    expect(hrefs(products)).toEqual([`/stores/${SHARED}/team-access`, "/help"]);
  });

  it("leaves the owner's sidebar unchanged (no shared page, tags ignored)", () => {
    const owner = resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn });
    expect(hrefs(owner)).not.toContain(`/stores/${SHARED}/team-access`);
    expect(hrefs(owner)).toEqual(hrefs(resolveSidebar(SIDEBAR_CONFIG, { storeId: SHARED, features: allOn, staff: null })));
    expect(hrefs(owner)).toContain("/wallet");
  });
});
