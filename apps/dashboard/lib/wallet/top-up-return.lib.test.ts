import { describe, expect, it } from "vitest";
import { TOP_UP_RETURN_MAX, isReturnablePage, safeTopUpReturnPath } from "./top-up-return.lib";

describe("safeTopUpReturnPath", () => {
  it("keeps a dashboard path with its query", () => {
    expect(safeTopUpReturnPath("/orders")).toBe("/orders");
    expect(safeTopUpReturnPath("/stores/abc/apps?tab=marketing")).toBe("/stores/abc/apps?tab=marketing");
    expect(safeTopUpReturnPath("/")).toBe("/");
  });

  it("drops a locale prefix", () => {
    expect(safeTopUpReturnPath("/en/coupons")).toBe("/coupons");
    expect(safeTopUpReturnPath("/ar")).toBe("/");
    expect(safeTopUpReturnPath("/english")).toBe("/english");
  });

  it("refuses other origins and tricks", () => {
    for (const bad of [
      "https://evil.com",
      "//evil.com",
      "/\\evil.com",
      "/%5Cevil.com\\",
      "javascript:alert(1)",
      "evil.com",
      "/orders\n",
      "/orders\u0000",
      "/en//evil.com",
      "",
    ]) {
      expect(safeTopUpReturnPath(bad), bad).toBeNull();
    }
  });

  it("refuses the wallet, auth pages and API routes", () => {
    for (const bad of ["/wallet", "/wallet?topup=1", "/wallet/top-up?topUp=x", "/en/wallet", "/financial", "/login", "/signup?next=/", "/api/x", "/print/orders", "/oauth/authorize"]) {
      expect(safeTopUpReturnPath(bad), bad).toBeNull();
    }
    expect(safeTopUpReturnPath("/wallets-guide")).toBe("/wallets-guide");
  });

  it("refuses non-strings and long values", () => {
    expect(safeTopUpReturnPath(null)).toBeNull();
    expect(safeTopUpReturnPath(42)).toBeNull();
    expect(safeTopUpReturnPath(["/orders"])).toBeNull();
    expect(safeTopUpReturnPath(`/${"a".repeat(TOP_UP_RETURN_MAX)}`)).toBeNull();
  });

  it("isReturnablePage follows the same rules", () => {
    expect(isReturnablePage("/orders")).toBe(true);
    expect(isReturnablePage("/wallet")).toBe(false);
  });
});
