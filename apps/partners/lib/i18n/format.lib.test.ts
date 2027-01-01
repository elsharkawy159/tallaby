import { describe, expect, it } from "vitest";
import { formatDay, formatEgp, formatMoment, formatMonth, formatNumber, formatPercent } from "./format.lib";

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
  it("shows a moment in Cairo's time, not the browser's", () => {
    expect(formatMoment("2026-12-31T22:30:00Z", "en")).toMatch(/1 Jan 2027.*00:30/);
  });
  it("names a month, short for a chart and whole for a list", () => {
    expect([formatMonth("2026-03", "en"), formatMonth("2026-03", "en", "long")]).toEqual(["Mar", "March 2026"]);
    expect([formatMonth("2026-12", "ar"), formatMonth("2026-12", "ar", "long")]).toEqual(["ديسمبر", "ديسمبر 2026"]);
  });
  it("says nothing for a missing rate", () => {
    expect(formatPercent(null, "en")).toBe("—");
  });
});

describe("formatEgp", () => {
  it("shows piastres only when there are any", () => {
    expect([formatEgp(119_900, "ar"), formatEgp(119_900, "en")]).toEqual(["1,199 جنيه", "EGP 1,199"]);
    expect([formatEgp(23_980, "ar"), formatEgp(23_980, "en")]).toEqual(["239.80 جنيه", "EGP 239.80"]);
    expect([formatEgp(-5_050, "ar"), formatEgp(-5_050, "en")]).toEqual(["\u200e-50.50 جنيه", "-EGP 50.50"]);
  });
});
