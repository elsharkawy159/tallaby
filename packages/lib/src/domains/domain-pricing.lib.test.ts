import { describe, expect, it } from "vitest";

import {
  domainKeyword,
  domainNameProblem,
  domainPricePiastres,
  isBlockedDomainCountry,
  normalizeDomainName,
  usdToCents,
} from "./domain-pricing.lib";

describe("domainPricePiastres", () => {
  it("converts at 56, adds EGP 150 and rounds up to EGP 50", () => {
    // $10.99 → 1099 × 56 = 61,544 + 15,000 = 76,544 → EGP 800.
    expect(domainPricePiastres(1099)).toBe(80_000);
    // A $1.99 first year (.store promo) still carries the margin: 11,144 + 15,000 → EGP 300.
    expect(domainPricePiastres(199)).toBe(30_000);
  });

  it("keeps an exact step as it is", () => {
    // 625 × 56 = 35,000 + 15,000 = 50,000 → EGP 500 exactly.
    expect(domainPricePiastres(625)).toBe(50_000);
  });

  it("refuses fractions and negatives", () => {
    expect(() => domainPricePiastres(10.5)).toThrow(RangeError);
    expect(() => domainPricePiastres(-1)).toThrow(RangeError);
  });
});

describe("usdToCents", () => {
  it("rounds float API amounts to whole cents", () => {
    expect(usdToCents(10.99)).toBe(1099);
    expect(usdToCents(0.1 + 0.2)).toBe(30);
    expect(() => usdToCents(Number.NaN)).toThrow(RangeError);
  });
});

describe("domain names", () => {
  it("normalises what sellers paste", () => {
    expect(normalizeDomainName("  https://www.Faster-EG.com/shop?x=1 ")).toBe("faster-eg.com");
    expect(normalizeDomainName("faster.store.")).toBe("faster.store");
  });

  it("accepts one label on a listed ending", () => {
    expect(domainNameProblem("faster-eg.com")).toBeNull();
    expect(domainNameProblem("a1.xyz")).toBeNull();
  });

  it("names the problem", () => {
    expect(domainNameProblem("")).toBe("empty");
    expect(domainNameProblem("shop.faster.com")).toBe("invalid");
    expect(domainNameProblem("faster.eg")).toBe("tld");
    // Left out on purpose: a $1.49 first year, then $76 a year.
    expect(domainNameProblem("faster.store")).toBe("tld");
    expect(domainNameProblem("-faster.com")).toBe("invalid");
    expect(domainNameProblem("xn--mgb.com")).toBe("invalid");
    expect(domainNameProblem("mytallaby.com")).toBe("reserved");
    expect(domainNameProblem(`${"a".repeat(64)}.com`)).toBe("too_long");
  });

  it("makes a keyword from a store name", () => {
    expect(domainKeyword("Faster Store!!")).toBe("faster-store");
    expect(domainKeyword("faster.com")).toBe("faster");
    expect(domainKeyword("متجر")).toBe("");
  });
});

describe("blocked countries", () => {
  it("blocks comprehensively sanctioned countries only", () => {
    expect(isBlockedDomainCountry("ir")).toBe(true);
    expect(isBlockedDomainCountry("EG")).toBe(false);
  });
});
