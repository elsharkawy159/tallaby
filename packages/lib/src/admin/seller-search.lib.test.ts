import { describe, expect, it } from "vitest";
import { SELLER_SEARCH_MAX, containsPattern, orderNumberTerm, phoneSearchDigits, sellerSearchTerms } from "./seller-search.lib";

describe("sellerSearchTerms", () => {
  it("ignores empty, short and non-string input", () => {
    expect(sellerSearchTerms(undefined)).toBeNull();
    expect(sellerSearchTerms(42)).toBeNull();
    expect(sellerSearchTerms("  ")).toBeNull();
    expect(sellerSearchTerms(" a ")).toBeNull();
  });

  it("keeps a name as typed and collapses spaces", () => {
    expect(sellerSearchTerms("  Nour   Store ")).toEqual({ text: "Nour Store", host: "nour store", subdomain: null });
  });

  it("reads the subdomain of a tallaby.com link", () => {
    expect(sellerSearchTerms("https://nour.tallaby.com/products/x?y=1")).toEqual({
      text: "https://nour.tallaby.com/products/x?y=1",
      host: "nour.tallaby.com",
      subdomain: "nour",
    });
    expect(sellerSearchTerms("NOUR.tallaby.com")?.subdomain).toBe("nour");
    expect(sellerSearchTerms("www.nour.tallaby.com")?.subdomain).toBe("nour");
    expect(sellerSearchTerms("tallaby.com")?.subdomain).toBeNull();
  });

  it("reads the subdomain of a mytallaby.com link", () => {
    expect(sellerSearchTerms("https://nour.mytallaby.com/products/x")).toMatchObject({
      host: "nour.mytallaby.com",
      subdomain: "nour",
    });
    expect(sellerSearchTerms("mytallaby.com")?.subdomain).toBeNull();
  });

  it("strips scheme, www, port and path from a custom domain", () => {
    expect(sellerSearchTerms("http://www.Nour-Shop.com:443/ar/cart")).toMatchObject({
      host: "nour-shop.com",
      subdomain: null,
    });
    expect(sellerSearchTerms("nour-shop.com.")?.host).toBe("nour-shop.com");
  });

  it("cuts very long input", () => {
    expect(sellerSearchTerms("x".repeat(500))?.text).toHaveLength(SELLER_SEARCH_MAX);
  });
});

describe("phoneSearchDigits", () => {
  it("drops the country code or leading zero, so every way of writing it matches", () => {
    for (const typed of ["01001234567", "+20 100 123 4567", "0020-100-123-4567", "201001234567", "1001234567", "٠١٠٠١٢٣٤٥٦٧"]) {
      expect(phoneSearchDigits(typed)).toBe("1001234567");
    }
  });

  it("ignores text that is not a phone number", () => {
    for (const typed of ["nour", "ORD123456", "012", "", "+"]) expect(phoneSearchDigits(typed)).toBeNull();
  });
});

describe("orderNumberTerm", () => {
  it("takes a number with or without #", () => {
    expect(orderNumberTerm(" #ORD4F7 ")).toBe("ORD4F7");
    expect(orderNumberTerm("4f7x")).toBe("4f7x");
    expect(orderNumberTerm("ORDABCDEFGH")).toBe("ORDABCDEFGH");
  });

  it("ignores names, short text and other types", () => {
    for (const input of ["nour", "7", "#", 42, undefined]) expect(orderNumberTerm(input)).toBeNull();
  });
});

describe("containsPattern", () => {
  it("escapes LIKE wildcards", () => {
    expect(containsPattern("50%_off\\")).toBe("%50\\%\\_off\\\\%");
  });
});
