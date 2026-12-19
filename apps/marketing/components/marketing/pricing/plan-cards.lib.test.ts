import { describe, expect, it } from "vitest";
import { PLANS, aiCreditsMonthlyShown } from "@workspace/lib/plans";
import { PLAN_CARD_IDS, formatPlanAmount, paidPlanPrice, planCardLimits } from "./plan-cards.lib";

describe("paidPlanPrice", () => {
  it("is the monthly table price, per month, on monthly billing", () => {
    expect(paidPlanPrice("EGP", "growth", "monthly")).toEqual({ total: 499, perMonth: 499 });
    expect(paidPlanPrice("EGP", "pro", "monthly")).toEqual({ total: 1499, perMonth: 1499 });
    expect(paidPlanPrice("USD", "growth", "monthly")).toEqual({ total: 10, perMonth: 10 });
    expect(paidPlanPrice("USD", "pro", "monthly")).toEqual({ total: 29, perMonth: 29 });
  });

  it("charges 10 months for a year, with the per-month equivalent", () => {
    expect(paidPlanPrice("EGP", "growth", "yearly")).toEqual({ total: 4990, perMonth: 416 });
    expect(paidPlanPrice("EGP", "pro", "yearly")).toEqual({ total: 14_990, perMonth: 1249 });
    expect(paidPlanPrice("USD", "growth", "yearly")).toEqual({ total: 100, perMonth: 8.33 });
    expect(paidPlanPrice("USD", "pro", "yearly")).toEqual({ total: 290, perMonth: 24.17 });
    expect(paidPlanPrice("EUR", "growth", "yearly")).toEqual({ total: 90, perMonth: 7.5 });
  });
});

describe("formatPlanAmount", () => {
  it("uses Latin digits and grouping, and two decimals only when there is a fraction", () => {
    expect(formatPlanAmount(14_990)).toBe("14,990");
    expect(formatPlanAmount(499)).toBe("499");
    expect(formatPlanAmount(8.33)).toBe("8.33");
    expect(formatPlanAmount(7.5)).toBe("7.50");
  });
});

describe("planCardLimits", () => {
  it("shows three cards: Free, Growth and Pro", () => {
    expect(PLAN_CARD_IDS).toEqual(["free", "growth", "pro"]);
  });

  it("reads every limit from the plans module", () => {
    expect(planCardLimits("free")).toEqual({ stores: 1, aiCreditsMonthly: 120, emailsMonthly: 500, storeLanguages: 2, staff: 2, orderFeeCents: 3 });
    expect(planCardLimits("growth")).toEqual({ stores: 5, aiCreditsMonthly: 600, emailsMonthly: 3000, storeLanguages: 3, staff: 5, orderFeeCents: null });
    expect(planCardLimits("pro")).toEqual({ stores: 10, aiCreditsMonthly: 2000, emailsMonthly: 10_000, storeLanguages: null, staff: 10, orderFeeCents: null });
    for (const id of PLAN_CARD_IDS) {
      expect(planCardLimits(id).stores).toBe(PLANS[id].maxStores);
      expect(planCardLimits(id).aiCreditsMonthly).toBe(aiCreditsMonthlyShown(id));
    }
  });
});
