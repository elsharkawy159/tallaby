import { describe, expect, it } from "vitest";
import { activeBottomNavKey, bottomNavAction, bottomNavEntries, bottomNavHiddenOn, bottomNavLinks, moreSheetEntries } from "./bottom-nav.lib";

const entries = bottomNavEntries("s1");
const links = bottomNavLinks(entries);
const active = (pathname: string) => activeBottomNavKey(entries, links, pathname);

describe("bottomNavLinks", () => {
  it("uses the sidebar's hrefs for the selected store", () => {
    expect(links).toEqual([
      { key: "dashboard", href: "/" },
      { key: "ordersGroup", href: "/stores/s1/orders" },
      { key: "products", href: "/stores/s1/products" },
    ]);
  });

  it("opens the store-less product list with no store", () => {
    expect(bottomNavLinks(bottomNavEntries(null)).find((l) => l.key === "products")?.href).toBe("/products");
  });

  it("keeps the Orders tab with no store (/orders sends the seller to My stores)", () => {
    expect(bottomNavLinks(bottomNavEntries(null)).find((l) => l.key === "ordersGroup")?.href).toBe("/orders");
  });
});

describe("activeBottomNavKey", () => {
  it("matches Home only on the home page", () => {
    expect(active("/")).toBe("dashboard");
  });

  it("lights Products for the product pages the sidebar groups under it", () => {
    expect(active("/stores/s1/products")).toBe("products");
    expect(active("/stores/s1/products/inventory")).toBe("products");
    // Not a sidebar link: falls back to the section it sits under.
    expect(active("/stores/s1/products/bulk-edit")).toBe("products");
  });

  it("lights Orders for orders pages, delivery tracking and riders included (F-145)", () => {
    expect(active("/stores/s1/orders")).toBe("ordersGroup");
    expect(active("/stores/s1/orders/missed")).toBe("ordersGroup");
    expect(active("/stores/s1/orders/abc-123")).toBe("ordersGroup");
    expect(active("/stores/s1/orders/delivery")).toBe("ordersGroup");
    expect(active("/stores/s1/orders/riders")).toBe("ordersGroup");
  });

  it("lights More on every other section and the account block", () => {
    expect(active("/stores/s1/customers")).toBe("more");
    expect(active("/stores/s1/reviews")).toBe("more");
    expect(active("/stores/s1/website/templates")).toBe("more");
    expect(active("/stores/s1/settings")).toBe("more");
    expect(active("/stores/s1/settings/payments")).toBe("more");
    expect(active("/wallet")).toBe("more");
    expect(active("/stores/s1/reports")).toBe("more");
    expect(active("/stores/s1/coupons")).toBe("more");
  });

  it("lights nothing on pages outside every menu", () => {
    expect(active("/stores")).toBeNull();
  });
});

describe("bottomNavHiddenOn", () => {
  it("hides on pages with their own bottom bar", () => {
    expect(bottomNavHiddenOn("/stores/s1/products/add")).toBe(true);
    expect(bottomNavHiddenOn("/stores/s1/products/add/ai")).toBe(true);
    expect(bottomNavHiddenOn("/stores/s1/products/p1/edit")).toBe(true);
  });

  it("shows everywhere else", () => {
    expect(bottomNavHiddenOn("/")).toBe(false);
    expect(bottomNavHiddenOn("/stores/s1/products")).toBe(false);
    expect(bottomNavHiddenOn("/stores/s1/products/inventory")).toBe(false);
    expect(bottomNavHiddenOn("/stores/s1/marketing/emails")).toBe(false);
    expect(bottomNavHiddenOn("/orders")).toBe(false);
  });
});

describe("bottomNavAction", () => {
  it("shows Tallaby Mate in Search's place while Mate is on", () => {
    expect(bottomNavAction(true)).toBe("mate");
  });

  it("keeps Search while Mate is off or not allowed", () => {
    expect(bottomNavAction(false)).toBe("search");
  });

  it("keeps the three links either way", () => {
    expect(links.map((l) => l.key)).toEqual(["dashboard", "ordersGroup", "products"]);
  });
});

describe("moreSheetEntries", () => {
  it("marks the paid reports like the sidebar (F-204)", () => {
    const pills = (locked: boolean) => moreSheetEntries("s1", {}, locked).sections.flatMap((e) => (e.kind === "group" ? e.items : [])).filter((i) => i.planBadge).map((i) => i.key);
    expect(pills(true)).toEqual(["reportProducts", "reportChannels"]);
    expect(pills(false)).toEqual([]);
  });

  it("lists the sections without a tab, then the account block", () => {
    const { sections, account } = moreSheetEntries("s1", { storeBuilder: true, talent: true });
    expect(sections.map((e) => e.key)).toEqual(["customersGroup", "marketing", "insights", "websiteContent", "domain", "apps", "settingsGroup"]);
    expect(account.map((e) => e.key)).toEqual(["wallet", "earn", "freelancers", "help", "roadmap"]);
    // Marketing ends with Sales apps (owner, 2026-12-13), like the sidebar.
    const marketing = sections.find((e) => e.key === "marketing");
    expect(marketing?.kind === "group" ? marketing.items.at(-1)?.href : null).toBe("/stores/s1/marketing/tracking");
  });

  it("follows the seller's features and store, like the sidebar", () => {
    expect(moreSheetEntries("s1", {}).sections.map((e) => e.key)).not.toContain("websiteContent");
    // Customers, Marketing and Insights are all store pages (F-145d; statements merged into Reports, 2026-12-14).
    expect(moreSheetEntries(null, { storeBuilder: true }).sections.map((e) => e.key)).toEqual([]);
  });
});
