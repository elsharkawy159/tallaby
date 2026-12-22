import { describe, expect, it } from "vitest";
import { legacyFeeUsdCentsToPiastres } from "./legacy-fee.lib";

describe("legacyFeeUsdCentsToPiastres", () => {
  it("is cents x rate in piastres, rounded up to a whole piastre", () => {
    // 3 x 53.9007 = 161.7021 piastres -> 162.
    expect(legacyFeeUsdCentsToPiastres(3, "53.9007")).toBe(162);
    expect(legacyFeeUsdCentsToPiastres(3, 50)).toBe(150);
    // An exact figure is not rounded up.
    expect(legacyFeeUsdCentsToPiastres(2, "50.0000")).toBe(100);
    expect(legacyFeeUsdCentsToPiastres(0, 50)).toBe(0);
  });

  it("never reaches for a float: the rate is read in 1/10000 units", () => {
    // 100 x 0.1 + 0.2 style traps: 7 x 53.9007 = 377.3049 -> 378.
    expect(legacyFeeUsdCentsToPiastres(7, "53.9007")).toBe(378);
  });

  it("charges nothing without a usable rate or amount", () => {
    for (const rate of [null, undefined, "", 0, -1, "abc", Number.NaN]) {
      expect(legacyFeeUsdCentsToPiastres(3, rate)).toBeNull();
    }
    expect(legacyFeeUsdCentsToPiastres(-1, 50)).toBeNull();
    expect(legacyFeeUsdCentsToPiastres(1.5, 50)).toBeNull();
  });
});
