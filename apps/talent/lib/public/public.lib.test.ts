import { describe, expect, it } from "vitest";
import type { TalentCategory } from "@workspace/lib/freelancers";
import { categoryTotals, excerpt, isIndexedCategory, isPlainList, isShown, jsonLd, listHref, parseListFilters } from "./public.lib";

const category = (key: string, parentKey: string | null = null): TalentCategory => ({ key, parentKey, nameAr: key, nameEn: key, slug: key, position: 0, isActive: true });

describe("list filters", () => {
  it("reads what the address says and drops the rest", () => {
    expect(parseListFilters({})).toEqual({ q: "", category: "", sort: "top", page: 1 });
    expect(parseListFilters({ q: ["  logo ", "x"], category: "paid-ads", sort: "new", page: "3" })).toEqual({ q: "logo", category: "paid-ads", sort: "new", page: 3 });
    expect(parseListFilters({ q: "x".repeat(300), category: "../a", sort: "drop", page: "-1" })).toEqual({ q: "x".repeat(100), category: "", sort: "top", page: 1 });
    expect(parseListFilters({ page: "0" }).page).toBe(1);
  });

  it("writes them back without the defaults", () => {
    expect(listHref("/services", { q: "", sort: "top", page: 1 })).toBe("/services");
    expect(listHref("/freelancers", { q: "a&b", category: "design", sort: "new", page: 2 })).toBe("/freelancers?q=a%26b&category=design&sort=new&page=2");
  });

  it("only the plain list is for search engines", () => {
    expect(isPlainList(parseListFilters({}))).toBe(true);
    for (const params of [{ q: "a" }, { category: "design" }, { sort: "new" }, { page: "2" }]) expect(isPlainList(parseListFilters(params))).toBe(false);
  });
});

it("counts a main category with its subcategories", () => {
  const totals = categoryTotals([category("a"), category("b", "a"), category("c")], { a: 1, b: 2 });
  expect(totals).toEqual({ a: 3, b: 2, c: 0 });
  expect([totals.a, totals.b, undefined].map(isIndexedCategory)).toEqual([true, false, false]);
});

it("knows which services others see", () => {
  expect((["live", "edit_in_review", "edit_rejected"] as const).every((state) => isShown({ state, isVisible: true }))).toBe(true);
  expect((["in_review", "rejected", "hidden"] as const).some((state) => isShown({ state, isVisible: true }))).toBe(false);
  expect(isShown({ state: "edit_in_review", isVisible: false })).toBe(false);
});

it("cuts a description between words", () => {
  expect(excerpt("a  b\nc")).toBe("a b c");
  const long = excerpt("word ".repeat(60));
  expect(long.length).toBeLessThanOrEqual(156);
  expect(long.endsWith("word…")).toBe(true);
});

it("a text can't leave the JSON-LD script", () => {
  const out = jsonLd({ name: "</script><script>alert(1)</script>" });
  expect(out).not.toContain("<");
  expect(JSON.parse(out)).toEqual({ name: "</script><script>alert(1)</script>" });
});
