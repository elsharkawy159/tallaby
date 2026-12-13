import { describe, expect, it } from "vitest";
import { DOCS_LINKS } from "@workspace/lib/docs/docs-links";
import { pageDocsPath } from "./page-help.lib";

describe("pageDocsPath", () => {
  it("matches an account page, with or without the locale prefix and query", () => {
    expect(pageDocsPath("/coupons")).toBe(DOCS_LINKS["/coupons"]);
    expect(pageDocsPath("/en/coupons?tab=1#x")).toBe(DOCS_LINKS["/coupons"]);
    expect(pageDocsPath("/ar/orders/missed")).toBe(DOCS_LINKS["/orders/missed"]);
  });

  it("reads a store id as [storeId]", () => {
    expect(pageDocsPath("/stores/5b8c0c3e-1111-4222-8333-444455556666/settings/domain")).toBe("/start/custom-domain");
    expect(pageDocsPath("/en/stores/abc/products/inventory/")).toBe(DOCS_LINKS["/stores/[storeId]/products/inventory"]);
  });

  it("matches Home and the store list", () => {
    expect(pageDocsPath("/")).toBe(DOCS_LINKS["/"]);
    expect(pageDocsPath("/en")).toBe(DOCS_LINKS["/"]);
    expect(pageDocsPath("/stores")).toBe(DOCS_LINKS["/stores"]);
  });

  it("returns null for a page without a docs link", () => {
    expect(pageDocsPath("/stores/abc/products/xyz/edit")).toBeNull();
    expect(pageDocsPath("/orders/123")).toBeNull();
    expect(pageDocsPath("/ai-builder")).toBeNull();
  });

  it("never matches app: keys, #section keys or object prototype names", () => {
    expect(pageDocsPath("/app:size_chart")).toBeNull();
    expect(pageDocsPath("/stores/abc/settings/delivery#free-shipping")).toBe(DOCS_LINKS["/stores/[storeId]/settings/delivery"]);
    expect(pageDocsPath("/constructor")).toBeNull();
    expect(pageDocsPath("/__proto__")).toBeNull();
  });

  it("returns null for bad input", () => {
    expect(pageDocsPath(null)).toBeNull();
    expect(pageDocsPath("")).toBeNull();
    expect(pageDocsPath("coupons")).toBeNull();
  });
});
