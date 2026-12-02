import { describe, expect, it } from "vitest";
import { parseSouqQuery } from "@workspace/lib/souq";
import {
  souqAppliedFilterCount,
  souqAppliedFilters,
  souqClearFiltersHref,
  souqListingHref,
  souqQuickPriceRanges,
} from "./souq-filters.lib";

const ctx = { basePath: "/c/shoes", locale: "ar" as const };

describe("souqAppliedFilters", () => {
  const query = parseSouqQuery({
    q: "حذاء",
    store: ["ward", "faster"],
    min: "100",
    max: "500",
    rating: "4",
    sale: "1",
    stock: "1",
    sort: "newest",
    page: "3",
  });

  it("gives one chip per filter, in a stable order, with store names from the facets", () => {
    const chips = souqAppliedFilters(query, { ...ctx, storeNames: new Map([["ward", "Ward"]]) });
    expect(chips.map((c) => c.key)).toEqual(["store:ward", "store:faster", "price", "rating", "sale", "stock"]);
    expect(chips[0]).toMatchObject({ kind: "store", name: "Ward" });
    // Unknown to the facets: the subdomain.
    expect(chips[1]).toMatchObject({ kind: "store", name: "faster" });
    expect(chips[2]).toMatchObject({ kind: "price", min: 100, max: 500 });
  });

  it("removing one filter keeps the others, the search and the sort, and resets the page", () => {
    const chips = souqAppliedFilters(query, ctx);
    const byKey = Object.fromEntries(chips.map((c) => [c.key, c.href]));
    expect(byKey["store:ward"]).toBe(
      "/c/shoes?q=%D8%AD%D8%B0%D8%A7%D8%A1&store=faster&min=100&max=500&rating=4&sale=1&stock=1&sort=newest",
    );
    expect(byKey.price).toBe("/c/shoes?q=%D8%AD%D8%B0%D8%A7%D8%A1&store=ward&store=faster&rating=4&sale=1&stock=1&sort=newest");
    expect(byKey.rating).not.toContain("rating=");
    expect(byKey.sale).not.toContain("sale=");
    expect(byKey.stock).not.toContain("stock=");
    for (const href of Object.values(byKey)) expect(href).not.toContain("page=");
  });

  it("English hrefs carry the /en prefix", () => {
    const [chip] = souqAppliedFilters(parseSouqQuery({ stock: "1" }), { basePath: "/deals", locale: "en" });
    expect(chip!.href).toBe("/en/deals");
  });

  it("no filters, no chips (search, sort and page are not filters)", () => {
    const q = parseSouqQuery({ q: "x", sort: "newest", page: "2", dept: "electronics" });
    expect(souqAppliedFilters(q, ctx)).toEqual([]);
    expect(souqAppliedFilterCount(q)).toBe(0);
  });

  it("a price with only one bound is still one chip", () => {
    const chips = souqAppliedFilters(parseSouqQuery({ max: "200" }), ctx);
    expect(chips).toEqual([{ kind: "price", key: "price", min: null, max: 200, href: "/c/shoes" }]);
  });

  it("counts each store and the price once", () => {
    expect(souqAppliedFilterCount(query)).toBe(6);
  });
});

describe("souqClearFiltersHref / souqListingHref", () => {
  it("clear all keeps the search words, the department scope and the sort, page 1", () => {
    const q = parseSouqQuery({ q: "x", dept: "electronics", store: "ward", sale: "1", sort: "price_asc", page: "4" });
    expect(souqClearFiltersHref(q, "/search", "ar")).toBe("/search?q=x&dept=electronics&sort=price_asc");
  });

  it("applying a quick range replaces the price and resets the page", () => {
    const q = parseSouqQuery({ min: "1", max: "2", stock: "1", page: "5" });
    expect(souqListingHref(q, { priceMin: 200, priceMax: 500 }, "/c/shoes", "ar")).toBe("/c/shoes?min=200&max=500&stock=1");
  });
});

describe("souqQuickPriceRanges", () => {
  it("splits a wide range into four buckets at nice numbers", () => {
    const ranges = souqQuickPriceRanges({ min: 45, max: 12500 });
    expect(ranges).toHaveLength(4);
    expect(ranges[0]).toEqual({ min: null, max: ranges[1]!.min });
    expect(ranges[3]!.max).toBeNull();
    const cuts = ranges.slice(1).map((r) => r.min!);
    for (const cut of cuts) expect(cut / 10 ** Math.floor(Math.log10(cut))).toSatisfy((m: number) => [1, 2, 2.5, 5].includes(m));
    expect([...cuts].sort((a, b) => a - b)).toEqual(cuts);
    expect(cuts[0]).toBeGreaterThan(45);
    expect(cuts[2]).toBeLessThan(12500);
    // Consecutive buckets share their edge.
    expect(ranges[1]!.max).toBe(ranges[2]!.min);
    expect(ranges[2]!.max).toBe(ranges[3]!.min);
  });

  it("example: 45 to 12,500 → up to 200, 200–500, 500–2,500... (log scale)", () => {
    expect(souqQuickPriceRanges({ min: 45, max: 12500 })).toEqual([
      { min: null, max: 200 },
      { min: 200, max: 500 },
      { min: 500, max: 2500 },
      { min: 2500, max: null },
    ]);
  });

  it("drops repeated cut points, so a short range gets fewer buckets", () => {
    const ranges = souqQuickPriceRanges({ min: 90, max: 260 });
    expect(ranges.length).toBeGreaterThanOrEqual(2);
    expect(ranges.length).toBeLessThanOrEqual(4);
    const mins = ranges.map((r) => r.min);
    expect(new Set(mins).size).toBe(mins.length);
  });

  it("none for no range, a narrow range or a tiny spread", () => {
    expect(souqQuickPriceRanges(null)).toEqual([]);
    expect(souqQuickPriceRanges({ min: 100, max: 150 })).toEqual([]);
    expect(souqQuickPriceRanges({ min: 5, max: 20 })).toEqual([]);
    expect(souqQuickPriceRanges({ min: Number.NaN, max: 100 })).toEqual([]);
  });

  it("a zero minimum still works (starts at 1)", () => {
    const ranges = souqQuickPriceRanges({ min: 0, max: 1000 });
    expect(ranges.length).toBeGreaterThanOrEqual(2);
    expect(ranges[0]!.min).toBeNull();
  });
});
