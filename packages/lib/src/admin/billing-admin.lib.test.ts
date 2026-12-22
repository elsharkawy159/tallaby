import { describe, expect, it } from "vitest";
import { billingSettingsSchema, isRateStale, rateAgeHours } from "./billing-admin.lib";

describe("billingSettingsSchema", () => {
  it("accepts a plausible rate or none", () => {
    for (const input of [{ rateOverride: null }, { rateOverride: 50.25 }]) {
      expect(billingSettingsSchema.safeParse(input).success).toBe(true);
    }
  });

  it("refuses an implausible rate and extra fields: no margin, no tax switch (no VAT), no billing switch", () => {
    for (const input of [
      { rateOverride: 5 },
      { rateOverride: 501 },
      { rateOverride: Number.NaN },
      { rateOverride: null, usdLive: true },
      { rateOverride: null, billingLive: true },
      { rateOverride: null, taxEnabled: true },
      { marginPercent: 2, rateOverride: null },
    ]) {
      expect(billingSettingsSchema.safeParse(input).success).toBe(false);
    }
  });
});

describe("billing page checks", () => {
  const now = new Date("2026-11-03T12:00:00Z");

  it("warns about a rate from 12 hours ago or older, or no rate at all", () => {
    expect(rateAgeHours("2026-11-03T09:30:00Z", now)).toBe(2);
    expect(isRateStale("2026-11-03T00:00:01Z", now)).toBe(false);
    expect(isRateStale("2026-11-03T00:00:00Z", now)).toBe(true);
    expect(rateAgeHours(null, now)).toBeNull();
    expect(isRateStale(null, now)).toBe(true);
  });
});
