import { describe, expect, it } from "vitest";
import { buildMateLinks, mateDashboardRoute, pageHrefForDocsPath, pickDocPaths } from "./mate-links.lib";

const STORE = "11111111-1111-4111-8111-111111111111";

describe("mateDashboardRoute", () => {
  it("drops the locale, the query and the store id", () => {
    expect(mateDashboardRoute(`/ar/stores/${STORE}/products?page=2`)).toBe("/stores/[storeId]/products");
    expect(mateDashboardRoute("/en")).toBe("/");
    expect(mateDashboardRoute("/coupons/")).toBe("/coupons");
  });
});

describe("pickDocPaths", () => {
  it("keeps only the paths that were sent, deduped, at most 2", () => {
    const sent = ["/marketing/coupons", "/orders/shipping", "/start/custom-domain"];
    expect(pickDocPaths(["/marketing/coupons#make-one", "/evil/page", "/marketing/coupons", "/orders/shipping", "/start/custom-domain"], sent)).toEqual([
      "/marketing/coupons",
      "/orders/shipping",
    ]);
    expect(pickDocPaths(["https://evil.example/x", "javascript:alert(1)"], sent)).toEqual([]);
  });
});

describe("pageHrefForDocsPath", () => {
  it("puts in the verified store id", () => {
    expect(pageHrefForDocsPath("/orders/shipping", { currentRoute: "/", storeId: STORE })).toBe(`/stores/${STORE}/settings/delivery`);
  });

  it("drops a page that needs a store when there is none", () => {
    expect(pageHrefForDocsPath("/orders/shipping", { currentRoute: "/", storeId: null })).toBeNull();
    expect(pageHrefForDocsPath("/marketing/coupons", { currentRoute: "/", storeId: null })).toBe("/coupons");
  });

  it("prefers the page the seller is on when several pages share a guide", () => {
    expect(pageHrefForDocsPath("/connect/tracking", { currentRoute: "/stores/[storeId]/tracking/google-analytics", storeId: STORE })).toBe(
      `/stores/${STORE}/tracking/google-analytics`,
    );
    expect(pageHrefForDocsPath("/connect/tracking", { currentRoute: "/", storeId: STORE })).toBe(`/stores/${STORE}/marketing/tracking`);
  });

  it("never uses app: keys or #section keys, and knows nothing of unknown guides", () => {
    expect(pageHrefForDocsPath("/apps/whatsapp-button", { currentRoute: "/", storeId: STORE })).toBeNull();
    expect(pageHrefForDocsPath("/marketing/free-shipping-and-minimum-order", { currentRoute: "/", storeId: STORE })).toBeNull();
    expect(pageHrefForDocsPath("/nope/nope", { currentRoute: "/", storeId: STORE })).toBeNull();
  });
});

describe("buildMateLinks", () => {
  it("builds a page link and a guide link in the seller's language", () => {
    const titleFor = (path: string) => (path === "/marketing/coupons" ? "الكوبونات" : null);
    const links = buildMateLinks({ docPaths: ["/marketing/coupons", "/apps/whatsapp-button"], locale: "ar", pagePath: `/ar/stores/${STORE}`, storeId: STORE, titleFor });
    expect(links).toHaveLength(3);
    expect(links[0]).toEqual({ kind: "page", href: `/stores/${STORE}/coupons`, docsPath: "/marketing/coupons" });
    expect(links[1]).toMatchObject({ kind: "docs", title: "الكوبونات" });
    expect(links[1]!.href).toMatch(/^https?:\/\/docs\.[^/]+\/ar\/marketing\/coupons$/);
    expect(links[2]!.href).toMatch(/\/ar\/apps\/whatsapp-button$/);
    // No title found: the link has none, and the panel falls back.
    expect(links[2]).not.toHaveProperty("title");
    const en = buildMateLinks({ docPaths: ["/marketing/coupons"], locale: "en", pagePath: "/en", storeId: null, titleFor: () => "  Coupons " });
    expect(en[1]!.href).toMatch(/^https?:\/\/docs\.[^/]+\/marketing\/coupons$/);
    expect(en[1]).toMatchObject({ title: "Coupons" });
  });
});
