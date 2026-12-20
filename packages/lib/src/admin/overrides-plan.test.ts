import { describe, expect, it } from "vitest";
import { sellerOverrideSchema } from "./admin.lib";
import { sellerChange } from "./overrides.server";

const SELLER = "33333333-3333-4333-8333-333333333333";
const NOW = new Date("2026-12-20T10:00:00.000Z");
const reason = "Seller asked on WhatsApp";

const paidGrowthYearly = {
  id: SELLER,
  plan: "growth",
  planExpiresAt: "2027-06-01T00:00:00.000Z",
  planAdminGranted: false,
  maxStoresOverride: null,
  feePlan: "flat_5",
  feeTrialEligible: false,
  feeTrialStartedAt: null,
  feeTrialEndsAt: null,
  isCommissionExempt: false,
};

const RESET = { planInterval: "monthly", planNext: null, planNextInterval: null };

describe("admin set_plan resets the billing interval and any scheduled change", () => {
  it("granting Pro clears the yearly interval and the scheduled next plan", () => {
    const o = sellerOverrideSchema.parse({ action: "set_plan", sellerId: SELLER, reason, plan: "pro" });
    const change = sellerChange(o, paidGrowthYearly, NOW);
    expect(change?.set).toMatchObject({ plan: "pro", planAdminGranted: true, planExpiresAt: null, ...RESET });
  });

  it("ending a plan (Free) clears them too", () => {
    const o = sellerOverrideSchema.parse({ action: "set_plan", sellerId: SELLER, reason, plan: "free" });
    const change = sellerChange(o, paidGrowthYearly, NOW);
    expect(change?.set).toMatchObject({ plan: "free", planAdminGranted: false, planExpiresAt: null, ...RESET });
  });

  it("refuses Growth at the schema", () => {
    expect(sellerOverrideSchema.safeParse({ action: "set_plan", sellerId: SELLER, reason, plan: "growth" }).success).toBe(false);
  });
});
