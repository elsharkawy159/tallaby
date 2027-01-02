import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TODO_TYPES } from "@workspace/lib/admin";
import { ADMIN_NOTIFICATION_TYPES, adminNotificationHref } from "@workspace/lib/notifications";
import type { AdminRole } from "@/lib/auth/middleware-types";
import {
  PINNED_SECTION_KEY,
  activePage,
  isActiveHref,
  linkCount,
  linkToday,
  sectionToday,
  menuPage,
  menuPages,
  pageMetadata,
  sectionCount,
  sectionTabs,
  sidebarSections,
  visibleSections,
} from "./sidebar.config";

const links = sidebarSections.flatMap((section) => section.links);
const link = (key: string) => links.find((entry) => entry.key === key)!;

const APP = path.resolve(__dirname, "../../..");
/** Every route of the admin: its address pattern and its page file. */
const routes = ["(dashboard)", "(builder)"].flatMap((group) =>
  readdirSync(path.join(APP, group), { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => file === "page.tsx" || file.endsWith("/page.tsx"))
    .map((file) => ({ group, file: path.join(APP, group, file), route: `/${file.replace(/\/?page\.tsx$/, "")}` })),
);
const pattern = (route: string) => new RegExp(`^${route.replace(/\[[^\]]+\]/g, "[^/]+")}$`);
const resolves = (href: string) => routes.some(({ route }) => pattern(route).test(href.split(/[?#]/)[0]!));

/** The menu before F-156d. Bookmarks and old messages still use these. */
const OLD_ADDRESSES = [
  "/", "/analytics", "/sellers", "/customers", "/seller-notifications", "/stores", "/domains", "/integrations", "/app-requests",
  "/theme-requests", "/media-buyers", "/products", "/categories", "/brands", "/orders", "/pending-carts", "/coupons", "/wallets",
  "/store-top-ups", "/tallaby-pay", "/referrals", "/payments", "/billing", "/whatsapp", "/fulfillment", "/shipping", "/ad-requests",
  "/ai-usage", "/ai-messages", "/mate-questions", "/blog", "/roadmap", "/audit", "/system", "/settings", "/affiliate", "/integration-errors",
];

describe("the menu", () => {
  it("is the links the owner agreed on (F-215) and ID checks (F-217), in their groups", () => {
    expect(sidebarSections.map((section) => [section.title, section.links.map((entry) => entry.title)])).toEqual([
      ["Overview", ["Home", "Notifications", "To do", "Analytics"]],
      ["Sellers", ["Sellers", "Stores", "Domains", "Messages"]],
      ["Orders and products", ["Orders", "Customers", "Products", "Categories", "Coupons"]],
      ["Partners and sales team", ["Partners", "People", "Leads", "Conflicts and requests", "Templates", "Access"]],
      ["Money", ["Wallets", "Tallaby Pay", "ID checks", "Payments", "Billing"]],
      ["Services", ["Shipping", "Apps", "WhatsApp", "Marketing"]],
      ["Tallaby", ["AI", "Blogs", "Roadmap"]],
      ["System", ["Audit log", "Health", "Settings"]],
    ]);
    expect(links).toHaveLength(34);
    expect(sidebarSections[0]!.key).toBe(PINNED_SECTION_KEY);
  });

  it("shows the sales team only to admins who can manage users", () => {
    const keys = (role: AdminRole) => visibleSections(role).flatMap((section) => section.links.map((entry) => entry.key));
    const all = links.map((entry) => entry.key);
    expect(keys("admin")).toEqual(all);
    expect(keys("super_admin")).toEqual(all);
    expect(keys("moderator")).toEqual(all.filter((key) => !key.startsWith("sales") && key !== "identityChecks"));
    expect(keys("moderator")).toContain("referrals");
  });

  it("has unique keys and addresses", () => {
    const unique = (values: string[]) => expect(new Set(values).size).toBe(values.length);
    unique(sidebarSections.map((section) => section.key));
    unique(links.map((entry) => entry.key));
    unique(menuPages.map((page) => page.href));
  });
});

describe("addresses", () => {
  it("every old address still opens a page", () => {
    expect(OLD_ADDRESSES.filter((href) => !resolves(href))).toEqual([]);
  });

  it("every menu page exists", () => {
    expect(menuPages.map((page) => page.href).filter((href) => !resolves(href))).toEqual([]);
  });

  it("every bell link opens a page, with and without its ids", () => {
    const id = "3f0f6a0e-6a39-4a1b-9f3c-0d2a6c1b7e55";
    const data = { productId: id, orderId: id, referrerId: id, partnerId: id, userId: id, personName: "Omar", requestId: id, count: 1 };
    const hrefs = ADMIN_NOTIFICATION_TYPES.flatMap((type) => [
      adminNotificationHref({ type, sellerId: id, storeId: id, data }),
      // A sign-in of a deleted account leads nowhere.
      type === "product_sign_in" ? "/" : adminNotificationHref({ type, sellerId: null, storeId: null, data: {} }),
    ]);
    expect(hrefs.filter((href) => href === null || !resolves(href))).toEqual([]);
  });

  it("does not take a made-up address for a page", () => {
    expect(resolves("/nothing-here")).toBe(false);
    expect(resolves("/sellers/1/2")).toBe(false);
  });
});

/** Old addresses that only send you on. */
const REDIRECT_PAGES = ["/integration-errors", "/media-buyers"];

describe("active link", () => {
  it("every page lights exactly one link", () => {
    const dashboard = routes.filter(({ group, route }) => group === "(dashboard)" && !REDIRECT_PAGES.includes(route));
    for (const { route } of dashboard) {
      const pathname = route.replace(/\[[^\]]+\]/g, "abc");
      const active = activePage(pathname);
      expect(active, pathname).not.toBeNull();
      expect(links.filter((entry) => entry === active!.link), pathname).toHaveLength(1);
    }
  });

  it("a link covers all its pages and what is under them", () => {
    const expected: Record<string, string> = {
      "/": "home",
      "/account-deletions": "todo",
      "/notifications": "notifications",
      "/pending-carts": "orders",
      "/store-blogs": "blog",
      "/store-top-ups": "wallets",
      "/wallets/sellers/1": "wallets",
      "/fulfillment/abc": "shipping",
      "/fulfillment/plans": "shipping",
      "/integrations": "apps",
      "/app-requests": "apps",
      "/freelancers": "marketing",
      "/ai-messages": "ai",
      "/mate-questions": "ai",
      "/theme-requests/1": "roadmap",
      "/brands": "categories",
      "/affiliate/1": "referrals",
      "/tallaby-pay/payouts": "tallabyPay",
      "/system": "health",
      "/sales/people/new": "salesPeople",
      "/sales/templates/1": "salesTemplates",
      "/sales/leads/1": "salesLeads",
      "/sales/leads/import": "salesLeads",
      "/sales/conflicts": "salesConflicts",
    };
    for (const [pathname, key] of Object.entries(expected)) expect(activePage(pathname)?.link.key, pathname).toBe(key);
  });

  it("does not match a sibling that only shares a prefix, or an unknown page", () => {
    expect(isActiveHref("/stores-archive", "/stores")).toBe(false);
    expect(isActiveHref("/orders", "/")).toBe(false);
    expect(activePage("/nothing-here")).toBeNull();
  });
});

describe("shared tab bars", () => {
  const PAIRS = [
    ["/notifications", "/notifications/settings"],
    ["/orders", "/pending-carts"],
    ["/categories", "/brands"],
    ["/referrals", "/affiliate"],
    ["/wallets", "/store-top-ups"],
    ["/shipping", "/fulfillment"],
    ["/integrations", "/app-requests"],
    ["/ad-requests", "/freelancers"],
    ["/ai-usage", "/ai-messages", "/chat-accounts", "/mate-questions"],
    ["/blog", "/store-blogs"],
    ["/roadmap", "/theme-requests", "/theme-reviews"],
  ];

  it("joins exactly the pages that share a link, and shows on each of them", () => {
    expect(links.filter((entry) => entry.pages.length > 1).map((entry) => entry.pages.map((page) => page.href))).toEqual(PAIRS);
    for (const pair of PAIRS) for (const href of pair) expect(sectionTabs(href)?.pages.map((page) => page.href)).toEqual(pair);
  });

  it("is not on detail pages or pages of their own", () => {
    for (const href of ["/", "/orders/1", "/todo", "/account-deletions", "/fulfillment/abc", "/fulfillment/plans", "/affiliate/1", "/wallets/sellers/1", "/theme-requests/1", "/referrals/1"]) {
      expect(sectionTabs(href), href).toBeNull();
    }
  });
});

describe("badges", () => {
  it("count only work someone must do, and To do counts all of it", () => {
    const counts = { top_up: 3, theme_request: 2, app_request: 1, integration: 4, account_deletion: 5, domain: null };
    expect(linkCount(link("wallets"), counts)).toBe(3);
    expect(linkCount(link("apps"), counts)).toBe(5);
    expect(linkCount(link("domains"), counts)).toBe(0);
    expect(linkCount(link("todo"), counts)).toBe(15);
    for (const key of ["customers", "orders", "stores", "notifications"]) expect(link(key).pages.every((page) => !page.todo), key).toBe(true);
  });

  it("new today is shown beside sellers, orders and partners only", () => {
    const today = { sellers: 1, orders: 2, partners: 3 };
    expect(links.flatMap((entry) => (linkToday(entry, today) ? [[entry.key, linkToday(entry, today)]] : []))).toEqual([
      ["sellers", 1],
      ["orders", 2],
      ["referrals", 3],
    ]);
    // A closed group shows its links' numbers.
    expect(visibleSections("admin").map((section) => sectionToday(section, today)).filter(Boolean)).toEqual([1, 2, 3]);
    expect(linkToday(link("orders"), null)).toBe(0);
  });

  it("each type is counted on one page besides To do, or handled from To do", () => {
    const owners = (type: string) =>
      menuPages.filter((page) => page.href !== "/todo" && (page.todo as readonly string[] | undefined)?.includes(type)).length;
    for (const type of TODO_TYPES) expect(owners(type), type).toBe(type === "account_deletion" ? 0 : 1);
  });

  it("a closed group shows the sum of its links", () => {
    const section = sidebarSections.find((entry) => entry.key === "services")!;
    expect(sectionCount(section, { integration: 2, ad_request: 1, fulfillment: null, seller: 9 })).toBe(3);
  });
});

describe("titles", () => {
  it("each page sets its browser tab title and shows the menu's title", () => {
    for (const page of menuPages) {
      const dir = path.join(APP, "(dashboard)", page.href.slice(1));
      const source = ["page.tsx", "layout.tsx"]
        .map((file) => path.join(dir, file))
        // The root layout is every page's.
        .filter((file) => existsSync(file) && !(page.href === "/" && file.endsWith("layout.tsx")))
        .map((file) => readFileSync(file, "utf8"))
        .join("\n");
      expect(source, page.href).toMatch(new RegExp(`pageMetadata\\(['"]${page.href}['"]\\)`));
      const shown = source.includes(`menuPage("${page.href}").title`) || source.includes(`title="${page.title}"`) || source.includes(`>${page.title}</h1>`);
      expect(shown, page.href).toBe(true);
    }
  });

  it("the browser tab title is the page's, the layout adds the rest", () => {
    expect(pageMetadata("/store-top-ups")).toEqual({ title: "Top-ups to review" });
    expect(() => menuPage("/nothing-here")).toThrow();
  });
});
