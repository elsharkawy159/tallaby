import { describe, expect, it } from "vitest";
import { PLAN_MONTHLY_PIASTRES } from "@workspace/lib/billing/plan-prices";
import { REFERRAL_EARN_MONTHS, REFERRAL_RATE_PERCENT } from "@workspace/lib/referrals";
import { CALCULATOR_MAX, calculatorPlans, parseMerchantCount, projectedEarnings } from "./calculator.lib";

describe("the earnings calculator", () => {
  it("takes the prices from the plans", () => {
    expect(calculatorPlans()).toEqual([
      { id: "basic", name: "Plus", price: PLAN_MONTHLY_PIASTRES.basic },
      { id: "pro", name: "Pro", price: PLAN_MONTHLY_PIASTRES.pro },
    ]);
  });

  it("is the program's share of what the merchants pay, for the earning year", () => {
    const monthly = (10 * 119_900 * REFERRAL_RATE_PERCENT) / 100;
    expect(projectedEarnings(10, 119_900)).toEqual({ monthly, total: monthly * REFERRAL_EARN_MONTHS });
    expect(projectedEarnings(0, 119_900)).toEqual({ monthly: 0, total: 0 });
  });

  it("rounds each commission down to the piastre, as a real one", () => {
    expect(projectedEarnings(3, 99).monthly).toBe(3 * Math.floor((99 * REFERRAL_RATE_PERCENT) / 100));
  });

  it("reads Arabic digits, and keeps the count whole and in range", () => {
    expect(["١٢", "12", "", "abc", "-4", "2.9", "999999"].map(parseMerchantCount)).toEqual([12, 12, 0, 0, 4, 29, CALCULATOR_MAX]);
  });
});
