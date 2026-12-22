import { describe, expect, it } from "vitest";
import {
  PLAN_LOCAL_PRICES,
  currencyForCountry,
  formatPlanPrice,
  planLocalPrice,
  planPiastres,
  PLAN_MONTHLY_PIASTRES,
  yearlyMonthlyEquivalentPiastres,
  planUsdCents,
  type PriceCurrency,
} from "./plan-prices.lib";

const currencies = Object.keys(PLAN_LOCAL_PRICES) as PriceCurrency[];

describe("plan prices", () => {
  it("returns the USD cents the wallet is debited", () => {
    expect(planUsdCents("basic", "monthly")).toBe(1000);
    expect(planUsdCents("basic", "yearly")).toBe(10000);
    expect(planUsdCents("pro", "monthly")).toBe(2900);
    expect(planUsdCents("pro", "yearly")).toBe(29000);
  });

  it("prices the plans in piastres, yearly = 10 x monthly (EGP pricing)", () => {
    expect(PLAN_MONTHLY_PIASTRES).toEqual({ basic: 49_900, pro: 149_900 });
    expect(planPiastres("basic", "monthly")).toBe(49_900);
    expect(planPiastres("basic", "yearly")).toBe(499_000);
    expect(planPiastres("pro", "monthly")).toBe(149_900);
    expect(planPiastres("pro", "yearly")).toBe(1_499_000);
    // The EGP display table is the same price as the piastre table.
    for (const plan of ["basic", "pro"] as const) {
      expect(planLocalPrice("EGP", plan, "monthly") * 100).toBe(planPiastres(plan, "monthly"));
      expect(planLocalPrice("EGP", plan, "yearly") * 100).toBe(planPiastres(plan, "yearly"));
    }
  });

  it("shows a yearly price as a whole-pound monthly figure", () => {
    // 4,990 / 12 = 415.83, shown as about EGP 416; 14,990 / 12 = 1,249.17, about EGP 1,249.
    expect(yearlyMonthlyEquivalentPiastres("basic")).toBe(41_600);
    expect(yearlyMonthlyEquivalentPiastres("pro")).toBe(124_900);
    for (const plan of ["basic", "pro"] as const) {
      expect(yearlyMonthlyEquivalentPiastres(plan) % 100).toBe(0);
      expect(yearlyMonthlyEquivalentPiastres(plan)).toBeLessThan(planPiastres(plan, "monthly"));
    }
  });

  it("has every plan in every currency, yearly = 10 x monthly", () => {
    expect(currencies.sort()).toEqual(["AED", "EGP", "EUR", "SAR", "USD"]);
    for (const c of currencies) {
      for (const p of ["basic", "pro"] as const) {
        expect(planLocalPrice(c, p, "monthly")).toBeGreaterThan(0);
        expect(planLocalPrice(c, p, "yearly")).toBe(10 * planLocalPrice(c, p, "monthly"));
      }
    }
    expect(planLocalPrice("EGP", "basic", "monthly")).toBe(499);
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
