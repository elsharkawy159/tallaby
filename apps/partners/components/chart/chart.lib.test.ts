import { describe, expect, it } from "vitest";
import { axisSteps, labelledIndexes } from "./chart.lib";

describe("chart axis", () => {
  it("ends at or above the highest value, in at most four round steps", () => {
    expect(axisSteps(3)).toEqual([0, 1, 2, 3]);
    expect(axisSteps(9)).toEqual([0, 5, 10]);
    expect(axisSteps(239.8)).toEqual([0, 100, 200, 300]);
    expect(axisSteps(12_400)).toEqual([0, 5_000, 10_000, 15_000]);
    expect(axisSteps(0.5)).toEqual([0, 1]);
  });

  it("names at most six columns, always the newest", () => {
    expect(labelledIndexes(7, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(labelledIndexes(12, 6)).toEqual([1, 3, 5, 7, 9, 11]);
    expect(labelledIndexes(30, 6)).toEqual([4, 9, 14, 19, 24, 29]);
  });
});
