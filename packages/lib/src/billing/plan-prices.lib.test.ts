import { describe, expect, it } from "vitest";
import { planCheckoutPiastres, planPiastres, PLAN_MONTHLY_PIASTRES, yearlyMonthlyEquivalentPiastres } from "./plan-prices.lib";

describe("plan prices", () => {
  it("prices the plans in piastres, yearly = 10 x monthly (EGP pricing)", () => {
    expect(PLAN_MONTHLY_PIASTRES).toEqual({ basic: 49_900, pro: 119_900 });
    expect(planPiastres("basic", "monthly")).toBe(49_900);
    expect(planPiastres("basic", "yearly")).toBe(499_000);
    expect(planPiastres("pro", "monthly")).toBe(119_900);
    expect(planPiastres("pro", "yearly")).toBe(1_199_000);
  });

  it("shows a yearly price as a whole-pound monthly figure", () => {
    // 4,990 / 12 = 415.83, shown as about EGP 416; 11,990 / 12 = 999.17, about EGP 999.
    expect(yearlyMonthlyEquivalentPiastres("basic")).toBe(41_600);
    expect(yearlyMonthlyEquivalentPiastres("pro")).toBe(99_900);
    for (const plan of ["basic", "pro"] as const) {
      expect(yearlyMonthlyEquivalentPiastres(plan) % 100).toBe(0);
      expect(yearlyMonthlyEquivalentPiastres(plan)).toBeLessThan(planPiastres(plan, "monthly"));
    }
  });

  it("asks the payment page for the price plus the wallet's debt, never less", () => {
    expect(planCheckoutPiastres(49_900, 0)).toBe(49_900);
    expect(planCheckoutPiastres(49_900, 30_000)).toBe(49_900);
    expect(planCheckoutPiastres(49_900, -5_000)).toBe(54_900);
  });
});
