import { describe, expect, it } from "vitest";
import { toPeriodStats, toStatNumber } from "./order-stats.lib";

describe("order stats", () => {
  it("adds counts that Postgres sent as strings (it showed 031163361314925)", () => {
    expect(["31", "16", "33"].map(toStatNumber).reduce((sum, n) => sum + n, 0)).toBe(80);
  });

  it("reads empty sums and missing rows as 0", () => {
    expect(toStatNumber(null)).toBe(0);
    expect(toStatNumber("4530.50")).toBe(4530.5);
    expect(toPeriodStats({ revenue: null, orders: "0" })).toEqual({ revenue: 0, orders: 0 });
    expect(toPeriodStats(undefined)).toEqual({ revenue: 0, orders: 0 });
  });
});
