import { describe, expect, it } from "vitest";
import { formatDay, formatEgp, formatNumber, formatPercent } from "./format.lib";

describe("numbers and days", () => {
  it("uses English digits in both languages", () => {
    expect([formatNumber(1234, "ar"), formatNumber(1234, "en")]).toEqual(["1,234", "1,234"]);
    expect(formatPercent(0.125, "en")).toBe("12.5%");
    expect(formatPercent(0.5, "ar").replace(/[\u200e\u200f\u061c]/g, "")).toBe("50%");
    expect(formatDay("2026-03-05", "ar")).toBe("5 مارس");
  });
  it("shows the day as it is, whatever the time zone", () => {
    expect(formatDay("2026-03-05", "en")).toBe("5 Mar");
  });
  it("says nothing for a missing rate", () => {
    expect(formatPercent(null, "en")).toBe("—");
  });
});

describe("formatEgp", () => {
  it("shows piastres only when there are any", () => {
    expect([formatEgp(119_900, "ar"), formatEgp(119_900, "en")]).toEqual(["1,199 جنيه", "EGP 1,199"]);
    expect([formatEgp(23_980, "ar"), formatEgp(23_980, "en")]).toEqual(["239.80 جنيه", "EGP 239.80"]);
    expect(formatEgp(-5_050, "en")).toBe("-EGP 50.50");
  });
});
