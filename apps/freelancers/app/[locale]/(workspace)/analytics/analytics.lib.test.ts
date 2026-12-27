import { describe, expect, it } from "vitest";
import { axisSteps, parsePeriod, percentChange } from "./analytics.lib";

describe("parsePeriod", () => {
  it("takes 7, 30 and 90, and reads anything else as 30", () => {
    expect([parsePeriod("7"), parsePeriod("30"), parsePeriod("90")]).toEqual([7, 30, 90]);
    expect([undefined, "", "8", "7.0", "abc", ["7", "90"]].map(parsePeriod)).toEqual([30, 30, 30, 30, 30, 30]);
  });
});

describe("percentChange", () => {
  it("compares with the period before", () => {
    expect(percentChange(15, 10)).toBe(50);
    expect(percentChange(5, 10)).toBe(-50);
    expect(percentChange(0, 10)).toBe(-100);
  });
  it("has no answer without a number to compare with", () => {
    expect(percentChange(5, 0)).toBeNull();
    expect(percentChange(0, 0)).toBeNull();
    expect(percentChange(null, 0.5)).toBeNull();
    expect(percentChange(0.5, null)).toBeNull();
  });
});

describe("axisSteps", () => {
  it("counts in round, whole steps up to the highest value", () => {
    expect(axisSteps(1)).toEqual([0, 1]);
    expect(axisSteps(4)).toEqual([0, 1, 2, 3, 4]);
    expect(axisSteps(5)).toEqual([0, 2, 4, 6]);
    expect(axisSteps(26)).toEqual([0, 10, 20, 30]);
    expect(axisSteps(562)).toEqual([0, 200, 400, 600]);
  });
});
