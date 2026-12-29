import { describe, expect, it } from "vitest";
import { contactText, freelancersHref, parseFreelancerFilters } from "./freelancers.lib";

describe("parseFreelancerFilters", () => {
  it("starts with every service, top rated first", () => {
    expect(parseFreelancerFilters({})).toEqual({ q: "", category: null, sort: "top", page: 1 });
  });

  it("reads the search, category, order and page", () => {
    expect(parseFreelancerFilters({ q: "  تصميم  ", category: "design", sort: "new", page: "3" })).toEqual({ q: "تصميم", category: "design", sort: "new", page: 3 });
  });

  it("ignores what a hand-typed link gets wrong", () => {
    expect(parseFreelancerFilters({ q: ["a", "b"], category: "../cars", sort: "price", page: "-2" })).toEqual({ q: "a", category: null, sort: "top", page: 1 });
    expect(parseFreelancerFilters({ q: "x".repeat(500), page: "1e9" }).q).toHaveLength(100);
    expect(parseFreelancerFilters({ page: "abc" }).page).toBe(1);
  });
});

describe("freelancersHref", () => {
  it("keeps the plain address for the first view", () => {
    expect(freelancersHref({ q: "", category: null, sort: "top", page: 1 })).toBe("/freelancers");
  });

  it("round-trips the filters", () => {
    const filters = { q: "صور منتجات", category: "product_photos", sort: "new", page: 2 } as const;
    const url = new URL(freelancersHref(filters), "https://dashboard.tallaby.com");
    expect(parseFreelancerFilters(Object.fromEntries(url.searchParams))).toEqual(filters);
  });
});

describe("contactText", () => {
  it("shows the number or email of an address", () => {
    expect(contactText("tel:+201012345678")).toBe("+201012345678");
    expect(contactText("mailto:a%2Bb@example.com?body=Hi%20there")).toBe("a+b@example.com");
  });
});
