import { describe, expect, it } from "vitest";
import { isCodeSearchLink } from "./code-search-link.lib";

describe("isCodeSearchLink", () => {
  it.each([
    ["/products", "ابحث عن منتج"],
    ["/products/", "بحث"],
    ["/en/products", "Search products"],
  ])("%s named %s is a search button", (href, name) => expect(isCodeSearchLink(href, name)).toBe(true));

  it.each([
    ["/products", "كل المنتجات"],
    ["/products", ""],
    ["/products", "Research kits"],
    ["/products?category=1", "ابحث في القسم"],
    ["/products/search-light", "Search light"],
    ["https://other.test/products", "Search"],
  ])("%s named %s stays a link", (href, name) => expect(isCodeSearchLink(href, name)).toBe(false));
});
