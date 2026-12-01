import { describe, expect, it } from "vitest";
import {
  isIndexableSouqQuery,
  parseSouqQuery,
  souqQueryToSearchParams,
} from "./souq-query.lib";
import type { SouqQuery } from "./souq.types";

const DEFAULT: SouqQuery = {
  q: null,
  dept: null,
  stores: [],
  priceMin: null,
  priceMax: null,
  minRating: null,
  onSale: false,
  inStock: false,
  sort: "relevance",
  page: 1,
};

const parse = (s: string) => parseSouqQuery(new URLSearchParams(s));

describe("parseSouqQuery", () => {
  it("returns the default query for empty params", () => {
    expect(parse("")).toEqual(DEFAULT);
  });

  it("clamps and cleans scalar params", () => {
    expect(parse("page=-1").page).toBe(1);
    expect(parse("page=99999").page).toBe(100);
    expect(parse("page=2.7").page).toBe(2);
    expect(parse("min=abc").priceMin).toBeNull();
    expect(parse("sort=drop").sort).toBe("relevance");
    expect(parse("sort=newest").sort).toBe("newest");
    expect(parse("rating=5").minRating).toBeNull();
    expect(parse("rating=4").minRating).toBe(4);
    expect(parse("sale=1").onSale).toBe(true);
    expect(parse("sale=yes").onSale).toBe(false);
    expect(parse("stock=1").inStock).toBe(true);
  });

  it("swaps min and max when reversed", () => {
    const q = parse("min=500&max=100");
    expect(q.priceMin).toBe(100);
    expect(q.priceMax).toBe(500);
  });

  it("keeps valid, lowercased, deduped stores up to 10", () => {
    const p = new URLSearchParams();
    p.append("store", "Ward");
    p.append("store", "ward");
    p.append("store", "bad name!");
    for (let i = 0; i < 27; i++) p.append("store", `shop${i}x`);
    const q = parseSouqQuery(p);
    expect(q.stores[0]).toBe("ward");
    expect(q.stores.length).toBeLessThanOrEqual(10);
    expect(q.stores).not.toContain("bad name!");
    expect(new Set(q.stores).size).toBe(q.stores.length);
  });

  it("keeps a slug-shaped dept and drops anything else", () => {
    expect(parse("dept=electronics").dept).toBe("electronics");
    expect(parse("dept=%20smart-watches%20").dept).toBe("smart-watches");
    expect(parse("dept=home_kitchen2").dept).toBe("home_kitchen2");
    expect(parse(`dept=${encodeURIComponent("إلكترونيات")}`).dept).toBe("إلكترونيات");
    expect(parse("dept=").dept).toBeNull();
    expect(parse("dept=a%2Fb").dept).toBeNull();
    expect(parse("dept=a%20b").dept).toBeNull();
    expect(parse("dept=%3Cscript%3E").dept).toBeNull();
    expect(parse(`dept=${"a".repeat(101)}`).dept).toBeNull();
    expect(parse(`dept=${"a".repeat(100)}`).dept).toHaveLength(100);
    expect(parseSouqQuery({ dept: ["phones", "x"] }).dept).toBe("phones");
  });

  it("trims and caps q", () => {
    expect(parse(`q=${"a".repeat(200)}`).q).toHaveLength(64);
    expect(parse("q=%20%20").q).toBeNull();
  });

  it("accepts a plain record", () => {
    expect(parseSouqQuery({ q: "x", store: ["ward"], page: "3" }).page).toBe(3);
  });

  it("round-trips a full query and emits nothing for the default", () => {
    const full: SouqQuery = {
      q: "تيشيرت",
      dept: "electronics",
      stores: ["ward", "nile"],
      priceMin: 10,
      priceMax: 900,
      minRating: 4,
      onSale: true,
      inStock: true,
      sort: "price_asc",
      page: 3,
    };
    expect(parseSouqQuery(souqQueryToSearchParams(full))).toEqual(full);
    expect(souqQueryToSearchParams(DEFAULT).toString()).toBe("");
    expect([...souqQueryToSearchParams(full).keys()]).toEqual([
      "q", "dept", "store", "store", "min", "max", "rating", "sale", "stock", "sort", "page",
    ]);
  });
});

describe("isIndexableSouqQuery", () => {
  it("is true only for the default query", () => {
    expect(isIndexableSouqQuery(DEFAULT)).toBe(true);
    expect(isIndexableSouqQuery({ ...DEFAULT, page: 2 })).toBe(false);
    expect(isIndexableSouqQuery({ ...DEFAULT, sort: "newest" })).toBe(false);
    expect(isIndexableSouqQuery({ ...DEFAULT, q: "x" })).toBe(false);
    expect(isIndexableSouqQuery({ ...DEFAULT, onSale: true })).toBe(false);
    expect(isIndexableSouqQuery({ ...DEFAULT, dept: "electronics" })).toBe(false);
  });
});
