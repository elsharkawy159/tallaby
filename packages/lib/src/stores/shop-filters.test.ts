import { describe, expect, it } from "vitest";
import { parseShopFiltersSetting, shopFiltersLayout } from "./shop-filters";

describe("shopFiltersLayout", () => {
  it("auto follows the theme", () => {
    expect(shopFiltersLayout("auto", "jouri")).toBe("top");
    expect(shopFiltersLayout("auto", "siyyan")).toBe("top");
    expect(shopFiltersLayout("auto", "khuzama")).toBe("top");
    expect(shopFiltersLayout("auto", "pure")).toBe("side");
    expect(shopFiltersLayout("auto", null)).toBe("side");
  });
  it("the seller's pick wins over the theme", () => {
    expect(shopFiltersLayout("off", "jouri")).toBe("off");
    expect(shopFiltersLayout("side", "jouri")).toBe("side");
    expect(shopFiltersLayout("top", "pure")).toBe("top");
  });
});

describe("parseShopFiltersSetting", () => {
  it("keeps the four values", () => {
    for (const v of ["auto", "side", "top", "off"] as const) expect(parseShopFiltersSetting({ shopFilters: v })).toBe(v);
  });
  it("anything else is auto", () => {
    expect(parseShopFiltersSetting({ shopFilters: "x" })).toBe("auto");
    expect(parseShopFiltersSetting({ shopFilters: 3 })).toBe("auto");
    expect(parseShopFiltersSetting({})).toBe("auto");
    expect(parseShopFiltersSetting(null)).toBe("auto");
    expect(parseShopFiltersSetting("side")).toBe("auto");
  });
});
