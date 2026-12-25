import { describe, expect, it } from "vitest";
import { SELLER_TABS, SELLER_TAB_LABELS, sellerCouponsPage, sellerTab } from "./seller-tabs.lib";

describe("seller page tabs", () => {
  it("keeps every tab that links and bookmarks use", () => {
    for (const tab of ["overview", "stores", "integrations", "coupons", "wallet", "fulfillment", "ads", "ai", "audit"]) {
      expect(sellerTab(tab)).toBe(tab);
    }
  });

  it("opens the plan controls on their own tab, and the overview for anything else", () => {
    expect(sellerTab("plan")).toBe("plan");
    expect(sellerTab(["wallet", "ads"])).toBe("wallet");
    for (const value of [undefined, "", "nope", []]) expect(sellerTab(value)).toBe("overview");
  });

  it("labels every tab", () => {
    expect(Object.keys(SELLER_TAB_LABELS)).toEqual([...SELLER_TABS]);
  });

  it("reads the coupons page number", () => {
    expect(sellerCouponsPage("3")).toBe(3);
    expect(sellerCouponsPage(["2", "9"])).toBe(2);
    for (const value of [undefined, "", "x", "0", "-4"]) expect(sellerCouponsPage(value)).toBe(1);
  });
});
