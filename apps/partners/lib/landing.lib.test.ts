import { describe, expect, it } from "vitest";
import { DEFAULT_PARTNER_TERMS } from "@workspace/lib/partners";
import { REFERRAL_MIN_PAYOUT_PIASTRES } from "@workspace/lib/referrals";
import { calculatorPlans } from "./calculator.lib";
import { exampleDashboard, merchantYear } from "./landing.lib";

describe("merchantYear", () => {
  it("is the partner's share of one payment, and of every month they earn", () => {
    expect(merchantYear(49_900, { ...DEFAULT_PARTNER_TERMS, percent: 20, months: 12 })).toEqual({ share: 9_980, total: 119_760 });
  });
});

describe("exampleDashboard", () => {
  const example = exampleDashboard(calculatorPlans()[0]!.price, DEFAULT_PARTNER_TERMS);

  it("adds up", () => {
    expect(example.months.reduce((a, b) => a + b, 0)).toBe(example.earned);
    expect(example.available).toBeLessThan(example.earned);
    expect(example.active).toBeLessThanOrEqual(example.signUps);
  });

  it("shows a balance that can be withdrawn", () => {
    expect(example.available).toBeGreaterThanOrEqual(REFERRAL_MIN_PAYOUT_PIASTRES);
  });
});
