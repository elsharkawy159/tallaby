import { describe, expect, it } from "vitest";
import {
  PLAN_LOCAL_PRICES,
  currencyForCountry,
  formatPlanPrice,
  planLocalPrice,
  planUsdCents,
  type PriceCurrency,
} from "./plan-prices.lib";

const currencies = Object.keys(PLAN_LOCAL_PRICES) as PriceCurrency[];

describe("plan prices", () => {
  it("returns the USD cents the wallet is debited", () => {
    expect(planUsdCents("growth", "monthly")).toBe(1000);
    expect(planUsdCents("growth", "yearly")).toBe(10000);
    expect(planUsdCents("pro", "monthly")).toBe(2900);
    expect(planUsdCents("pro", "yearly")).toBe(29000);
  });

  it("has every plan in every currency, yearly = 10 x monthly", () => {
    expect(currencies.sort()).toEqual(["AED", "EGP", "EUR", "SAR", "USD"]);
    for (const c of currencies) {
      for (const p of ["growth", "pro"] as const) {
        expect(planLocalPrice(c, p, "monthly")).toBeGreaterThan(0);
        expect(planLocalPrice(c, p, "yearly")).toBe(10 * planLocalPrice(c, p, "monthly"));
      }
    }
    expect(planLocalPrice("EGP", "growth", "monthly")).toBe(499);
    expect(planLocalPrice("EGP", "pro", "monthly")).toBe(1499);
  });

  it("maps countries to currencies, USD otherwise", () => {
    expect(currencyForCountry("EG")).toBe("EGP");
    expect(currencyForCountry("sa")).toBe("SAR");
    expect(currencyForCountry("AE")).toBe("AED");
    expect(currencyForCountry("DE")).toBe("EUR");
    expect(currencyForCountry("BR")).toBe("USD");
    expect(currencyForCountry(undefined)).toBe("USD");
    expect(currencyForCountry(null)).toBe("USD");
    expect(currencyForCountry("")).toBe("USD");
  });

  it("formats prices with Latin digits", () => {
    expect(formatPlanPrice("EGP", 499, "en")).toBe("499 EGP");
    expect(formatPlanPrice("USD", 2900, "en")).toBe("$2,900");
    expect(formatPlanPrice("EGP", 14990, "ar")).toBe("⁦14,990⁩ جنيه");
  });
});
