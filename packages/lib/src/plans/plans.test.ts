import { describe, expect, it } from "vitest";
import { AI_CREDITS_WEEKLY_NOT_ACTIVATED, aiCreditsMonthlyShown, canCreateStore, canUseStoreLanguages, cheapestPlanWith, getMaxStoreLanguages, getMaxStores, getPlanLimits, hasFeature, resolvePlanId } from "./index";
import { effectivePlanId, PLAN_LOCKS_FROM, planAllows } from "../billing/billing.lib";

describe("getPlanLimits", () => {
  it("gives the Free plan a limit of 1 store", () => {
    expect(getPlanLimits("free").maxStores).toBe(1);
  });

  it("defines the Basic plan", () => {
    expect(getPlanLimits("basic")).toEqual({
      maxStores: 5,
      aiCreditsWeekly: 150,
      emailsMonthly: 3000,
      maxStoreLanguages: 3,
      maxStaff: 5,
      chatRepliesMonthly: 1000,
      chatRepliesOnce: 0,
      chatKnowledgeMax: 100,
      ai: true,
      advancedSettings: false,
      customDomain: true,
      removeTallabyBadge: false,
      tallabyPay: true,
      affiliates: true,
      developerApi: false,
      googleSheets: true,
      advancedReports: true,
    });
  });

  it("gives the Pro plan a limit of 10 stores (owner, 2026-11-18)", () => {
    expect(getPlanLimits("pro").maxStores).toBe(10);
    expect(getMaxStores("pro")).toBe(10);
    expect(getMaxStores("free")).toBe(1);
    expect(getMaxStores("basic")).toBe(5);
  });

  it("falls back to Free for an unknown plan", () => {
    expect(getPlanLimits("enterprise-gold")).toEqual(getPlanLimits("free"));
  });

  it("falls back to Free for a missing plan", () => {
    expect(getPlanLimits(null)).toEqual(getPlanLimits("free"));
    expect(getPlanLimits(undefined)).toEqual(getPlanLimits("free"));
  });
});

describe("resolvePlanId", () => {
  it("keeps a known plan and maps anything else to free", () => {
    expect(resolvePlanId("free")).toBe("free");
    expect(resolvePlanId("FREE ")).toBe("free");
    expect(resolvePlanId("pro")).toBe("pro");
    expect(resolvePlanId("BASIC")).toBe("basic");
    expect(resolvePlanId("enterprise")).toBe("free");
  });
});

describe("canCreateStore", () => {
  it("allows the first store and refuses a second on Free", () => {
    expect(canCreateStore("free", 0)).toBe(true);
    expect(canCreateStore("free", 1)).toBe(false);
  });

  it("refuses when a Free seller already has three stores (kept, never deleted)", () => {
    expect(canCreateStore("free", 3)).toBe(false);
  });

  it("refuses when the count is already above the limit", () => {
    expect(canCreateStore("free", 7)).toBe(false);
  });

  it("uses an admin override when one is set (D27)", () => {
    expect(canCreateStore("free", 3, { maxStoresOverride: 5 })).toBe(true);
    expect(canCreateStore("free", 5, { maxStoresOverride: 5 })).toBe(false);
  });

  it("lets a Pro seller open up to 10 stores", () => {
    expect(canCreateStore("pro", 3)).toBe(true);
    expect(canCreateStore("pro", 9)).toBe(true);
    expect(canCreateStore("pro", 10)).toBe(false);
  });

  it("lets an admin override win over the Pro limit too", () => {
    expect(getMaxStores("pro", { maxStoresOverride: 4 })).toBe(4);
    expect(canCreateStore("pro", 4, { maxStoresOverride: 4 })).toBe(false);
    expect(getMaxStores("pro", { maxStoresOverride: 20 })).toBe(20);
  });

  it("ignores an invalid override", () => {
    expect(canCreateStore("free", 3, { maxStoresOverride: -1 })).toBe(false);
    expect(canCreateStore("free", 3, { maxStoresOverride: Number.NaN })).toBe(false);
  });
});

describe("hasFeature", () => {
  it("gives both plans AI, and only credits, emails and stores differ (owner, 2026-11-03, 2026-11-18)", () => {
    expect(hasFeature("free", "ai")).toBe(true);
    expect(hasFeature("free", "advancedSettings")).toBe(false);
    expect(getPlanLimits("free").aiCreditsWeekly).toBe(30);
    expect(getPlanLimits("basic").aiCreditsWeekly).toBe(150);
    expect(getPlanLimits("pro").aiCreditsWeekly).toBe(500);
    expect(aiCreditsMonthlyShown("free")).toBe(120);
    expect(aiCreditsMonthlyShown("basic")).toBe(600);
    expect(aiCreditsMonthlyShown("pro")).toBe(2000);
    expect(AI_CREDITS_WEEKLY_NOT_ACTIVATED).toBe(3);
    expect(getPlanLimits("free").emailsMonthly).toBe(500);
    expect(getPlanLimits("pro").emailsMonthly).toBe(10000);
    expect(hasFeature("basic", "removeTallabyBadge")).toBe(false);
    expect(hasFeature("pro", "removeTallabyBadge")).toBe(true);
  });

  it("keeps custom domains on for Free (today's behaviour)", () => {
    expect(hasFeature("free", "customDomain")).toBe(true);
  });

  it("lets only Basic and Pro turn Tallaby Pay on (owner, 2026-12-24)", () => {
    expect(hasFeature("free", "tallabyPay")).toBe(false);
    expect(hasFeature("basic", "tallabyPay")).toBe(true);
    expect(hasFeature("pro", "tallabyPay")).toBe(true);
    expect(hasFeature("unknown", "tallabyPay")).toBe(false);
  });

  it("uses Free features for an unknown plan", () => {
    expect(hasFeature("unknown", "customDomain")).toBe(true);
    expect(hasFeature("unknown", "advancedSettings")).toBe(false);
  });
});

describe("features by plan (F-204, owner 2026-12-31)", () => {
  const LOCKS = Date.parse(PLAN_LOCKS_FROM);
  const after = (ms: number) => new Date(LOCKS + ms);
  const HOUR = 3_600_000;

  it.each([
    ["developerApi", false, false, true, "pro"],
    ["googleSheets", false, true, true, "basic"],
    ["advancedReports", false, true, true, "basic"],
    ["tallabyPay", false, true, true, "basic"],
    ["affiliates", false, true, true, "basic"],
  ] as const)("%s: Free %s, Plus %s, Pro %s", (feature, free, plus, pro, cheapest) => {
    expect([planAllows({ plan: "free" }, feature), planAllows({ plan: "basic" }, feature), planAllows({ plan: "pro" }, feature)]).toEqual([free, plus, pro]);
    expect(cheapestPlanWith(feature)).toBe(cheapest);
    expect(planAllows({ plan: "unknown" }, feature)).toBe(false);
    expect(planAllows(null, feature)).toBe(false);
  });

  it("counts the grace days, and stops after them", () => {
    const seller = { plan: "pro", planExpiresAt: after(HOUR), planGraceUntil: after(3 * HOUR) };
    expect(planAllows(seller, "developerApi", { at: after(2 * HOUR) })).toBe(true);
    expect(planAllows(seller, "developerApi", { at: after(4 * HOUR) })).toBe(false);
  });

  it("keeps what was made before the locks started, on any plan, and nothing newer", () => {
    for (const plan of ["free", "basic"]) {
      expect(planAllows({ plan }, "developerApi", { createdAt: after(-1) })).toBe(true);
      expect(planAllows({ plan }, "developerApi", { createdAt: after(0).toISOString() })).toBe(false);
      // Making something new has no age.
      expect(planAllows({ plan }, "developerApi", { createdAt: null })).toBe(false);
    }
  });
});

describe("store languages (F-144, owner 2026-12-13)", () => {
  it("lets a Free store have 2 languages and Pro any number", () => {
    expect(getMaxStoreLanguages("free")).toBe(2);
    expect(getMaxStoreLanguages("pro")).toBeNull();
    expect(canUseStoreLanguages("free", 2)).toBe(true);
    expect(canUseStoreLanguages("free", 3)).toBe(false);
    expect(canUseStoreLanguages("pro", 50)).toBe(true);
    expect(canUseStoreLanguages("unknown", 3)).toBe(false);
  });

  it("gives a lapsed Pro seller Free's limit", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    const lapsed = { plan: "pro", planExpiresAt: new Date("2026-12-01T00:00:00Z"), planGraceUntil: new Date("2026-12-05T00:00:00Z") };
    const plan = effectivePlanId(lapsed, now);
    expect(getMaxStoreLanguages(plan)).toBe(2);
    expect(canUseStoreLanguages(plan, 3)).toBe(false);
  });

  it("gives an active Basic seller Basic's limits, not Pro's (Basic plan)", () => {
    const now = new Date("2026-12-19T12:00:00Z");
    const plan = effectivePlanId({ plan: "basic", planExpiresAt: "2027-01-19T00:00:00Z" }, now);
    expect(plan).toBe("basic");
    expect(getMaxStores(plan)).toBe(5);
    expect(getMaxStoreLanguages(plan)).toBe(3);
    expect(canUseStoreLanguages(plan, 4)).toBe(false);
  });
});

describe("staff seats (F-09, owner 2026-12-16)", () => {
  it("gives Free 2 staff seats and Pro 10, and an unknown plan Free's", () => {
    expect(getPlanLimits("free").maxStaff).toBe(3);
    expect(getPlanLimits("pro").maxStaff).toBe(15);
    expect(getPlanLimits("unknown").maxStaff).toBe(3);
  });
});
