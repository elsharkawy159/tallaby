import { describe, expect, it } from "vitest";
import {
  APP_USAGE_UNITS,
  appChargeAmount,
  appChargeReference,
  appPricePiastres,
  installPricePiastres,
  roundUpToHalfPound,
  isPaidAppPricing,
  isValidAppPricing,
  isValidAppUsageEvent,
  MAX_APP_USAGE_QUANTITY,
  type AppPricing,
} from "./app-pricing.lib";

describe("app pricing", () => {
  it("treats only free as unpaid", () => {
    expect(isPaidAppPricing({ model: "free" })).toBe(false);
    expect(isPaidAppPricing({ model: "one_time", usdCents: 100 })).toBe(true);
    expect(isPaidAppPricing({ model: "usage", usdCents: 1, unit: "action" })).toBe(true);
  });

  it("wants paid prices in whole, positive cents", () => {
    expect(isValidAppPricing({ model: "free" })).toBe(true);
    expect(isValidAppPricing({ model: "monthly", usdCents: 500 })).toBe(true);
    expect(isValidAppPricing({ model: "monthly", usdCents: 0 })).toBe(false);
    expect(isValidAppPricing({ model: "monthly", usdCents: -5 })).toBe(false);
    expect(isValidAppPricing({ model: "per_order", usdCents: 1.5 })).toBe(false);
  });

  it("wants a known unit for usage", () => {
    for (const unit of APP_USAGE_UNITS) expect(isValidAppPricing({ model: "usage", usdCents: 2, unit })).toBe(true);
    expect(isValidAppPricing({ model: "usage", usdCents: 2, unit: "week" } as unknown as AppPricing)).toBe(false);
  });

  it("makes a signed 2-decimal debit, also below a dollar and across a quantity", () => {
    expect(appChargeAmount(2900)).toBe("-29.00");
    expect(appChargeAmount(3)).toBe("-0.03");
    expect(appChargeAmount(7, 3)).toBe("-0.21");
  });

  it("takes an EGP price as it is and checks it", () => {
    expect(isValidAppPricing({ model: "monthly", usdCents: 100, piastres: 5000 })).toBe(true);
    expect(isValidAppPricing({ model: "monthly", usdCents: 100, piastres: 0 })).toBe(false);
    expect(isValidAppPricing({ model: "monthly", usdCents: 100, piastres: 50.5 })).toBe(false);
    expect(appChargeAmount(5000)).toBe("-50.00");
    expect(appChargeAmount(50, 3)).toBe("-1.50");
  });

  it("rounds a converted price up to a whole 50 piastres", () => {
    expect(roundUpToHalfPound(1)).toBe(50);
    expect(roundUpToHalfPound(50)).toBe(50);
    expect(roundUpToHalfPound(5391)).toBe(5400);
    // The manifest's own EGP price wins, with no rate at all.
    expect(appPricePiastres({ model: "monthly", usdCents: 100, piastres: 5000 }, null)).toBe(5000);
    // $1 at 53.9007 = 5390.07 piastres, rounded up to 5391, then to 5400.
    expect(appPricePiastres({ model: "monthly", usdCents: 100 }, 53.9007)).toBe(5400);
    expect(appPricePiastres({ model: "monthly", usdCents: 100 }, null)).toBeNull();
  });

  it("charges an install its price_piastres, else its USD price converted at the conversion rate", () => {
    expect(installPricePiastres({ pricePiastres: 400, priceUsdCents: 5 }, 53.9007)).toBe(400);
    expect(installPricePiastres({ pricePiastres: null, priceUsdCents: 100 }, 53.9007)).toBe(5400);
    expect(installPricePiastres({ pricePiastres: null, priceUsdCents: 5 }, 53.9007)).toBe(300);
    expect(installPricePiastres({ pricePiastres: null, priceUsdCents: 100 }, null)).toBeNull();
    expect(installPricePiastres({ pricePiastres: null, priceUsdCents: 100 }, 0)).toBeNull();
  });

  it("claims per store and app, per period, per order and per event", () => {
    const start = new Date("2026-11-03T10:00:00.000Z");
    expect(appChargeReference("s1", "a", { model: "one_time" })).toBe("s1:a");
    expect(appChargeReference("s1", "a", { model: "monthly", periodStart: start })).toBe("s1:a:2026-11-03T10:00:00.000Z");
    expect(appChargeReference("s1", "a", { model: "per_order", orderId: "o1" })).toBe("s1:a:order:o1");
    expect(appChargeReference("s1", "a", { model: "usage", eventId: "e1" })).toBe("s1:a:usage:e1");
    expect(appChargeReference("s2", "a", { model: "one_time" })).not.toBe(appChargeReference("s1", "a", { model: "one_time" }));
  });

  it("checks usage events", () => {
    expect(isValidAppUsageEvent("job-1:part.2", 1)).toBe(true);
    expect(isValidAppUsageEvent("job-1", MAX_APP_USAGE_QUANTITY)).toBe(true);
    expect(isValidAppUsageEvent("", 1)).toBe(false);
    expect(isValidAppUsageEvent("has space", 1)).toBe(false);
    expect(isValidAppUsageEvent("job-1", 0)).toBe(false);
    expect(isValidAppUsageEvent("job-1", 1.5)).toBe(false);
    expect(isValidAppUsageEvent("job-1", MAX_APP_USAGE_QUANTITY + 1)).toBe(false);
  });
});
