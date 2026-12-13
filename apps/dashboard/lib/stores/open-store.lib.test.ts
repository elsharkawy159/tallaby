import { describe, expect, it } from "vitest";
import { accountPageHref, isRouteHandlerHref, openStoreHref, OPEN_STORE_NEXT_MAX, safeNextPath } from "./open-store.lib";

const STORE = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const en = (path: string) => `/en${path}`;

describe("safeNextPath", () => {
  it("keeps a dashboard path with its query and hash", () => {
    expect(safeNextPath("/orders")).toBe("/orders");
    expect(safeNextPath("/en/orders/missed?range=7d#x")).toBe("/en/orders/missed?range=7d#x");
    expect(safeNextPath("/")).toBe("/");
  });

  it.each([
    null,
    undefined,
    "",
    "orders",
    "https://evil.com",
    "javascript:alert(1)",
    "//evil.com",
    "//evil.com/orders",
    "/\\evil.com",
    "\\\\evil.com",
    "/orders\\..\\x",
    "/orders\r\nSet-Cookie: x=1",
    "/orders\u0000",
    "/api/stores/x/open?next=/",
    "/api",
    "/API/x",
    `/${"a".repeat(OPEN_STORE_NEXT_MAX)}`,
  ])("falls back to / for %j", (value) => {
    expect(safeNextPath(value)).toBe("/");
  });

  it("keeps paths that only start like /api", () => {
    expect(safeNextPath("/apidocs")).toBe("/apidocs");
  });
});

describe("openStoreHref", () => {
  it("encodes the store id and next", () => {
    expect(openStoreHref(STORE, "/en/orders?x=1&y=2")).toBe(
      `/api/stores/${STORE}/open?next=${encodeURIComponent("/en/orders?x=1&y=2")}`,
    );
  });
});

describe("accountPageHref", () => {
  it("goes through the route for another store, with the localized path", () => {
    expect(accountPageHref("/coupons", STORE, OTHER, en)).toBe(openStoreHref(STORE, "/en/coupons"));
    expect(accountPageHref("/coupons", STORE, null, en)).toBe(openStoreHref(STORE, "/en/coupons"));
  });

  it("is the plain path for the selected store, no store or a non-uuid", () => {
    expect(accountPageHref("/coupons", STORE, STORE, en)).toBe("/coupons");
    expect(accountPageHref("/coupons", null, OTHER, en)).toBe("/coupons");
    expect(accountPageHref("/coupons", "all", OTHER, en)).toBe("/coupons");
  });
});

describe("isRouteHandlerHref", () => {
  it("spots /api hrefs only", () => {
    expect(isRouteHandlerHref(openStoreHref(STORE, "/"))).toBe(true);
    expect(isRouteHandlerHref("/orders")).toBe(false);
    expect(isRouteHandlerHref("/apidocs")).toBe(false);
  });
});
