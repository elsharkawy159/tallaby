import { describe, expect, it } from "vitest";
import { souqAmount, souqPriceParts, souqPriceText } from "./souq-price.lib";

describe("souqPriceText", () => {
  it("prints «950 جنيه» in Arabic, with Western digits", () => {
    expect(souqPriceText(950, "ar")).toBe("950 جنيه");
    expect(souqPriceText(12500, "ar")).toBe("12,500 جنيه");
    expect(souqPriceText(12500, "ar")).not.toMatch(/[٠-٩]/);
    expect(souqPriceText(950, "ar")).not.toContain("EGP");
  });

  it('prints "EGP 950" in English', () => {
    expect(souqPriceText(950, "en")).toBe("EGP 950");
    expect(souqPriceText(12500, "en")).toBe("EGP 12,500");
  });

  it("keeps up to two decimals and drops trailing zeros", () => {
    expect(souqPriceText(99.5, "en")).toBe("EGP 99.5");
    expect(souqPriceText(99.999, "ar")).toBe("100 جنيه");
    expect(souqPriceText(80, "en")).toBe("EGP 80");
  });

  it("prints 0 for a value that is not a number", () => {
    expect(souqPriceText(Number.NaN, "en")).toBe("EGP 0");
  });
});

describe("souqPriceParts and souqAmount", () => {
  it("puts the currency first only in English", () => {
    expect(souqPriceParts(1200, "en")).toEqual({ amount: "1,200", currency: "EGP", currencyFirst: true });
    expect(souqPriceParts(1200, "ar")).toEqual({ amount: "1,200", currency: "جنيه", currencyFirst: false });
    expect(souqAmount(1200, "ar")).toBe("1,200");
  });
});
