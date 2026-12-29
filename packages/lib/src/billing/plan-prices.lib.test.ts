import { describe, expect, it } from "vitest";
import { intervalFreeMonths, intervalMonths, monthlyEquivalentPiastres, planCheckoutPiastres, planPiastres, PLAN_INTERVALS, PLAN_MONTHLY_PIASTRES } from "./plan-prices.lib";

describe("plan prices", () => {
  it("prices the plans in piastres, yearly = 10 x monthly (EGP pricing)", () => {
    expect(PLAN_MONTHLY_PIASTRES).toEqual({ basic: 49_900, pro: 119_900 });
    expect(planPiastres("basic", "monthly")).toBe(49_900);
    expect(planPiastres("basic", "yearly")).toBe(499_000);
    expect(planPiastres("pro", "monthly")).toBe(119_900);
    expect(planPiastres("pro", "yearly")).toBe(1_199_000);
  });

  it("prices 3 months at 3 and 6 months at 5 (owner, 2026-12-29)", () => {
    expect(planPiastres("basic", "quarterly")).toBe(149_700);
    expect(planPiastres("basic", "half_yearly")).toBe(249_500);
    expect(planPiastres("pro", "quarterly")).toBe(359_700);
    expect(planPiastres("pro", "half_yearly")).toBe(599_500);
    expect(PLAN_INTERVALS.map(intervalMonths)).toEqual([1, 3, 6, 12]);
    expect(PLAN_INTERVALS.map(intervalFreeMonths)).toEqual([0, 0, 1, 2]);
  });

  it("shows a yearly price as a whole-pound monthly figure", () => {
    // 4,990 / 12 = 415.83, shown as about EGP 416; 11,990 / 12 = 999.17, about EGP 999.
    expect(monthlyEquivalentPiastres("basic", "yearly")).toBe(41_600);
    expect(monthlyEquivalentPiastres("pro", "yearly")).toBe(99_900);
    expect(monthlyEquivalentPiastres("basic", "quarterly")).toBe(49_900);
    for (const plan of ["basic", "pro"] as const) {
      expect(monthlyEquivalentPiastres(plan, "yearly") % 100).toBe(0);
      expect(monthlyEquivalentPiastres(plan, "yearly")).toBeLessThan(planPiastres(plan, "monthly"));
    }
  });

  it("asks the payment page for the price plus the wallet's debt, never less", () => {
    expect(planCheckoutPiastres(49_900, 0)).toBe(49_900);
    expect(planCheckoutPiastres(49_900, 30_000)).toBe(49_900);
    expect(planCheckoutPiastres(49_900, -5_000)).toBe(54_900);
  });
});
