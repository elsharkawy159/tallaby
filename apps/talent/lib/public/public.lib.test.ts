import { describe, expect, it } from "vitest";
import type { TalentCategory } from "@workspace/lib/freelancers";
import { categoryTotals, countFilters, excerpt, hasFilters, isIndexedCategory, isMarketplaceOpen, isPlainList, isShown, jsonLd, listHref, parseListFilters } from "./public.lib";

const category = (key: string, parentKey: string | null = null): TalentCategory => ({ key, parentKey, nameAr: key, nameEn: key, slug: key, position: 0, isActive: true });

const NONE = { q: "", category: "", sort: "top", page: 1, price: 0, currency: "EGP", days: 0, stars: 0, language: "", country: "", available: false };

describe("list filters", () => {
  it("reads what the address says and drops the rest", () => {
    expect(parseListFilters({})).toEqual(NONE);
    expect(parseListFilters({ q: ["  logo ", "x"], category: "paid-ads", sort: "new", page: "3" })).toEqual({ ...NONE, q: "logo", category: "paid-ads", sort: "new", page: 3 });
    expect(parseListFilters({ q: "x".repeat(300), category: "../a", sort: "drop", page: "-1" })).toEqual({ ...NONE, q: "x".repeat(100) });
    const on = { price: "500", currency: "SAR", days: "7", stars: "4", language: "ar", country: "EG", available: "1" };
    expect(parseListFilters(on)).toEqual({ ...NONE, price: 500, currency: "SAR", days: 7, stars: 4, language: "ar", country: "EG", available: true });
    expect(parseListFilters({ price: "-5", currency: "XXX", days: "6", stars: "3", language: "xx", country: "eg'", available: "yes" })).toEqual(NONE);
    // A form sends the empty ones too.
    expect(parseListFilters({ q: "", price: "", currency: "EGP", days: "", stars: "" })).toEqual(NONE);
    expect(parseListFilters({ page: "0" }).page).toBe(1);
  });

  it("writes them back without the defaults", () => {
    expect(listHref("/services", { q: "", sort: "top", page: 1 })).toBe("/services");
    expect(listHref("/freelancers", { q: "a&b", category: "design", sort: "new", page: 2 })).toBe("/freelancers?q=a%26b&category=design&sort=new&page=2");
    const on = parseListFilters({ price: "500", currency: "SAR", days: "7", stars: "4", language: "ar", country: "EG", available: "1" });
    expect(listHref("/x", on)).toBe("/x?price=500&currency=SAR&days=7&stars=4&language=ar&country=EG&available=1");
    expect(listHref("/x", parseListFilters({ currency: "SAR" }))).toBe("/x");
  });

  it("only the plain list is for search engines", () => {
    expect(isPlainList(parseListFilters({}))).toBe(true);
    for (const params of [{ q: "a" }, { category: "design" }, { sort: "new" }, { page: "2" }, { price: "9" }, { days: "3" }, { stars: "4" }, { language: "ar" }, { country: "EG" }, { available: "1" }]) expect(isPlainList(parseListFilters(params))).toBe(false);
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

it("counts a list's own filters", () => {
  const filters = parseListFilters({ q: "a", price: "9", stars: "4", country: "EG" });
  expect([countFilters(filters, "services"), countFilters(filters, "people")]).toEqual([2, 2]);
  expect([hasFilters(filters), hasFilters(parseListFilters({ sort: "new", page: "2" }))]).toEqual([true, false]);
});

it("opens the marketplace with three services", () => {
  expect([{}, { design: 2 }, { design: 2, video: 1 }].map(isMarketplaceOpen)).toEqual([false, false, true]);
});
