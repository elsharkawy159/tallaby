import { readdirSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { legacyProductsTarget } from "@/lib/products/product-routes.lib";
import {
  isStorelessStorePath,
  MOVED_STORE_PAGES,
  STORE_SECTIONS,
  STORE_SETTINGS_PAGES,
  storeIdFromPath,
  storelessTarget,
  storePageHref,
  toStorelessPath,
} from "./storeless-routes.lib";

const ID = "22222222-2222-4222-8222-222222222222";
const S = `/stores/${ID}`;
const segs = (p: string) => p.split("/").filter(Boolean);

const MAIN = path.resolve(__dirname, "../../app/[locale]/(main)");
const STORE_DIR = path.join(MAIN, "stores/[storeId]");

/** Every page under stores/[storeId], as a URL tail with sample values for dynamic segments. */
function storePageRoutes(dir = STORE_DIR, prefix = ""): string[] {
  const out: string[] = [];
  if (prefix && existsSync(path.join(dir, "page.tsx"))) out.push(prefix);
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (!statSync(full).isDirectory() || name.startsWith("_") || name.startsWith("[[...")) continue;
    const segment = name.startsWith("[") ? `sample-${name.replace(/\W/g, "")}` : name;
    out.push(...storePageRoutes(full, `${prefix}/${segment}`));
  }
  return out;
}

describe("route constants match the file tree", () => {
  it("STORE_SECTIONS lists every store section folder", () => {
    const folders = readdirSync(STORE_DIR).filter(
      (n) => statSync(path.join(STORE_DIR, n)).isDirectory() && !n.startsWith("[") && !n.startsWith("_"),
    );
    expect([...STORE_SECTIONS].sort()).toEqual(folders.sort());
  });

  it("STORE_SETTINGS_PAGES lists every store settings sub-page", () => {
    const dir = path.join(STORE_DIR, "settings");
    const pages = readdirSync(dir).filter((n) => existsSync(path.join(dir, n, "page.tsx")));
    expect([...STORE_SETTINGS_PAGES].sort()).toEqual(pages.sort());
  });

  it("no store settings page name is also an account settings page", () => {
    const account = readdirSync(path.join(MAIN, "settings")).filter((n) => existsSync(path.join(MAIN, "settings", n, "page.tsx")));
    expect(account.length).toBeGreaterThan(0);
    for (const name of account) expect(STORE_SETTINGS_PAGES as readonly string[]).not.toContain(name);
  });
});

describe("storelessTarget", () => {
  it.each([
    ["/website", `${S}/website`],
    ["/website/design", `${S}/website/design`],
    ["/website/blog/abc", `${S}/website/blog/abc`],
    ["/analytics", `${S}/analytics`],
    ["/apps", `${S}/apps`],
    ["/apps/size_chart/settings", `${S}/apps/size_chart/settings`],
    ["/catalog", `${S}/catalog`],
    ["/earnings", `${S}/earnings`],
    ["/tracking/pixels", `${S}/tracking/pixels`],
    ["/settings/payments", `${S}/settings/payments`],
    ["/settings/sales-popup", `${S}/settings/sales-popup`],
    ["/settings/app", `${S}/settings/app`],
    ["/settings/delivery", `${S}/settings/delivery`],
    ["/settings/tracking", `${S}/settings/tracking`],
    ["/stores/website", `${S}/website`],
    ["/stores/settings", `${S}/settings`],
    ["/stores/settings/payments", `${S}/settings/payments`],
    ["/stores/shipping", `${S}/shipping`],
    ["/stores/welcome", `${S}/welcome`],
    ["/stores/products/add", `${S}/products/add`],
  ])("%s → %s", (from, to) => {
    expect(storelessTarget(segs(from), ID, {})).toBe(to);
    expect(isStorelessStorePath(segs(from))).toBe(true);
  });

  it("keeps the query string, repeated keys included", () => {
    expect(storelessTarget(["settings", "payments"], ID, { tab: "cod", x: ["1", "2"] })).toBe(
      `${S}/settings/payments?tab=cod&x=1&x=2`,
    );
    expect(storelessTarget(["website", "forms"], ID, { q: "a b&c" })).toBe(`${S}/website/forms?q=a+b%26c`);
  });

  it.each([
    [[]],
    [["settings"]],
    [["settings", "plan"]],
    [["settings", "fulfillment"]],
    [["settings", "unknown"]],
    [["orders", "scan"]],
    [["orders", "customers", "x"]],
    [["customers"]],
    [["wallet"]],
    [["stores"]],
    [["stores", ID]],
    [["stores", ID, "website"]],
    [["stores", "unknown"]],
    [["products"]],
    [["welcome"]],
    [["shipping"]],
    [["Website"]],
    [["foo", "bar"]],
  ])("%j is not a store link", (path) => {
    expect(storelessTarget(path, ID, {})).toBeNull();
    expect(isStorelessStorePath(path)).toBe(false);
  });

  it("never builds an open redirect or climbs out of the store", () => {
    expect(storelessTarget(["website", ".."], ID)).toBeNull();
    expect(storelessTarget(["website", ".", "x"], ID)).toBeNull();
    expect(storelessTarget(["website", ""], ID)).toBeNull();
    expect(storelessTarget(["stores", "settings", "..", ".."], ID)).toBeNull();
    expect(storelessTarget(["", "evil.com"], ID)).toBeNull();
    expect(storelessTarget(["//evil.com"], ID)).toBeNull();
    // Decoded slashes and backslashes stay inside one encoded segment.
    expect(storelessTarget(["website", "/evil.com"], ID)).toBe(`${S}/website/%2Fevil.com`);
    expect(storelessTarget(["website", "a/../../b"], ID)).toBe(`${S}/website/a%2F..%2F..%2Fb`);
    expect(storelessTarget(["website", "\\evil.com"], ID)).toBe(`${S}/website/%5Cevil.com`);
    expect(storelessTarget(["website"], "")).toBeNull();
    expect(storelessTarget(["website"], "a/b")).toBe("/stores/a%2Fb/website");
    for (const p of [["website", "x"], ["settings", "payments"], ["stores", "shipping"]]) {
      expect(storelessTarget(p, ID, { next: "//evil.com" })).toMatch(/^\/stores\/[^/]/);
    }
  });
});

// F-145d: Orders and Customers moved under their store; the old addresses redirect.
describe("moved account pages", () => {
  it.each([
    ["/orders", `${S}/orders`],
    ["/orders/missed", `${S}/orders/missed`],
    ["/orders/pending-carts", `${S}/orders/pending-carts`],
    ["/orders/delivery", `${S}/orders/delivery`],
    ["/orders/riders", `${S}/orders/riders`],
    ["/orders/new", `${S}/orders/new`],
    ["/orders/customers", `${S}/customers`],
    ["/stores/orders/missed", `${S}/orders/missed`],
    ["/stores/customers", `${S}/customers`],
    // Part 2: marketing, reviews and reports.
    ["/coupons", `${S}/coupons`],
    ["/marketing/discounts", `${S}/marketing/discounts`],
    ["/marketing/emails", `${S}/marketing/emails`],
    ["/marketing/catalog", `${S}/marketing/catalog`],
    ["/marketing/subscribers", `${S}/subscribers`],
    ["/reviews", `${S}/reviews`],
    ["/reports", `${S}/reports`],
    // Account statements was merged into Reports (2026-12-14).
    ["/financial", `${S}/reports`],
    ["/stores/reports/statistics", `${S}/reports/statistics`],
    // Old Insights links still open: those addresses redirect.
    ["/stores/insights/visits", `${S}/insights/visits`],
    ["/stores/insights/reports", `${S}/insights/reports`],
    ["/stores/reports", `${S}/reports`],
    ["/stores/subscribers", `${S}/subscribers`],
  ])("%s → %s", (from, to) => {
    expect(storelessTarget(segs(from), ID, {})).toBe(to);
  });

  it("keeps the whole query, so emails, push and the bell keep opening the order", () => {
    const order = "33333333-3333-4333-8333-333333333333";
    expect(storelessTarget(["orders"], ID, { order })).toBe(`${S}/orders?order=${order}`);
    expect(storelessTarget(["orders"], ID, { tab: "new", q: "a b", page: "2" })).toBe(`${S}/orders?tab=new&q=a+b&page=2`);
    expect(storelessTarget(["orders", "customers"], ID, { tag: ["vip", "x"] })).toBe(`${S}/customers?tag=vip&tag=x`);
    expect(storelessTarget(["reports"], ID, { range: "90" })).toBe(`${S}/reports?range=90`);
    expect(storelessTarget(["financial"], ID, { range: "7" })).toBe(`${S}/reports?range=7`);
    expect(storelessTarget(["marketing", "subscribers"], ID, { q: "a", page: "2" })).toBe(`${S}/subscribers?q=a&page=2`);
  });

  it("keeps the Advertise page as an account page", () => {
    for (const p of [["marketing"], ["financial", "top-up"], ["marketing", "unknown"], ["coupons", "x"], ["insights", "reports"], ["subscribers"]]) {
      expect(isStorelessStorePath(p), p.join("/")).toBe(false);
    }
  });

  it("has a redirect page for every old address and a store page for every new one", () => {
    for (const [from, to] of Object.entries(MOVED_STORE_PAGES)) {
      expect(existsSync(path.join(MAIN, from, "page.tsx"))).toBe(true);
      expect(existsSync(path.join(STORE_DIR, to, "page.tsx"))).toBe(true);
    }
  });

  it("storePageHref links a moved page to a store, query and hash kept", () => {
    expect(storePageHref(ID, "/orders?order=1")).toBe(`${S}/orders?order=1`);
    expect(storePageHref(ID, "/orders/customers")).toBe(`${S}/customers`);
    expect(storePageHref(ID, "/orders/delivery#top")).toBe(`${S}/orders/delivery#top`);
    // No store: the old address, which redirects to the selected store.
    expect(storePageHref(null, "/orders?order=1")).toBe("/orders?order=1");
    expect(storePageHref(ID, "/coupons")).toBe(`${S}/coupons`);
    expect(storePageHref(ID, "/marketing/subscribers?page=2")).toBe(`${S}/subscribers?page=2`);
    expect(storePageHref(ID, "/reports?range=7")).toBe(`${S}/reports?range=7`);
    expect(storePageHref(ID, "/financial")).toBe(`${S}/reports`);
    // Not a moved page: unchanged.
    expect(storePageHref(ID, "/financial/top-up")).toBe("/financial/top-up");
    expect(storePageHref(ID, "/wallet")).toBe("/wallet");
  });

  it("storeIdFromPath takes only one of the seller's own stores from the address", () => {
    expect(storeIdFromPath(`${S}/orders`, [ID])).toBe(ID);
    expect(storeIdFromPath(`/en${S}/customers?x=1`, [ID])).toBe(ID);
    expect(storeIdFromPath(S, [ID])).toBe(ID);
    expect(storeIdFromPath(`${S}/orders`, [])).toBeNull();
    expect(storeIdFromPath("/stores/website", ["website"])).toBeNull();
    expect(storeIdFromPath("/orders", [ID])).toBeNull();
  });
});

describe("toStorelessPath", () => {
  it.each([
    [`${S}/settings/payments`, "/settings/payments"],
    [`/en${S}/settings/payments`, "/settings/payments"],
    [`/ar${S}/website`, "/website"],
    [`${S}/website`, "/website"],
    [`${S}/website/domain/seo`, "/website/domain/seo"],
    [`${S}/analytics?range=7d`, "/analytics?range=7d"],
    [`${S}/apps/size_chart`, "/apps/size_chart"],
    [`${S}/products`, "/products"],
    [`${S}/products/inventory?low=1`, "/products/inventory?low=1"],
    [`${S}/welcome`, "/welcome"],
    [`${S}/shipping`, "/stores/shipping"],
    [`${S}/settings`, "/stores/settings"],
    [`${S}/settings/`, "/stores/settings"],
    [`${S}/orders?order=1`, "/orders?order=1"],
    [`${S}/orders/missed`, "/orders/missed"],
    [`${S}/customers`, "/orders/customers"],
    [`${S}/coupons`, "/coupons"],
    [`${S}/subscribers?page=2`, "/marketing/subscribers?page=2"],
    [`${S}/marketing/emails`, "/marketing/emails"],
    [`${S}/reviews`, "/reviews"],
    // Two old addresses open Reports; the copy is always the canonical `/reports`, never `/financial`.
    [`${S}/reports?range=7`, "/reports?range=7"],
    [`${S}/reports`, "/reports"],
    [`${S}/reports/statistics`, "/stores/reports/statistics"],
    [`${S}/orders/unknown`, "/stores/orders/unknown"],
    [S, "/stores"],
    [`${S}/`, "/stores"],
  ])("%s → %s", (from, to) => {
    expect(toStorelessPath(from)).toBe(to);
  });

  it.each([
    "/orders",
    "/settings",
    "/settings/plan",
    "/stores",
    "/stores/not-a-uuid/website",
    `${S}/editor`,
    "/",
    "",
  ])("leaves %s unchanged", (p) => {
    expect(toStorelessPath(p)).toBe(p);
  });

  // A copied link opens in the seller's own language, so the locale always goes.
  it.each([
    ["/en/orders", "/orders"],
    ["/ar/orders?status=new", "/orders?status=new"],
    ["/en/settings/plan", "/settings/plan"],
    [`/en${S}/editor`, `${S}/editor`],
    ["/en/stores/not-a-uuid/website", "/stores/not-a-uuid/website"],
    ["/en", "/"],
    ["/ar?x=1", "/?x=1"],
    ["/english/orders", "/english/orders"],
  ])("drops the locale of %s → %s", (from, to) => {
    expect(toStorelessPath(from)).toBe(to);
  });

  it("round trip: every store page maps back to itself", () => {
    const routes = storePageRoutes();
    expect(routes).toContain("/settings/payments");
    expect(routes).toContain("/website/domain/sitemap");
    for (const route of routes) {
      const original = `${S}${route}`;
      const storeless = toStorelessPath(original);
      expect(storeless.startsWith("/stores/" + ID)).toBe(false);
      const [first, ...rest] = segs(storeless);
      if (first === "products") {
        // Through the existing /products/[[...path]] redirect page.
        expect(legacyProductsTarget(ID, rest)).toBe(original);
      } else if (first === "welcome") {
        // Through the /welcome redirect page (to the home since the welcome page was removed, 2026-11-28).
        expect(route).toBe("/welcome");
      } else {
        expect(storelessTarget(segs(storeless), ID, {})).toBe(original);
      }
      expect(toStorelessPath(`/en${original}`)).toBe(storeless);
    }
  });
});
