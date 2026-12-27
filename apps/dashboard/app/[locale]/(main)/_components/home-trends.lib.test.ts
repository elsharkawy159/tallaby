import { describe, expect, it } from "vitest";
import { firstKeptDay, share, trendPoints } from "./home-trends.lib";

describe("share", () => {
  it("is null with nothing to divide by, and never passes 100%", () => {
    expect(share(3, 0)).toBeNull();
    expect(share(1, 4)).toBe(0.25);
    expect(share(5, 4)).toBe(1);
  });
});

describe("firstKeptDay", () => {
  it("is null when the whole period is kept", () => {
    // The last 30 days, today included, start on 2026-11-28.
    expect(firstKeptDay("2026-11-28", "2026-12-27", 30)).toBeNull();
    expect(firstKeptDay("2026-12-21", "2026-12-27", 30)).toBeNull();
  });

  it("is the first kept day when the period starts before it", () => {
    expect(firstKeptDay("2026-11-27", "2026-12-27", 30)).toBe("2026-11-28");
    expect(firstKeptDay("2026-09-29", "2026-12-27", 30)).toBe("2026-11-28");
  });
});

describe("trendPoints", () => {
  const base = {
    start: "2026-12-25",
    days: 3,
    visits: [
      { day: "2026-12-25", visits: 10 },
      { day: "2026-12-27", visits: 4 },
    ],
    activity: [{ day: "2026-12-25", checkouts: 5, orders: 2 }],
    sales: [
      { day: "2026-12-25", revenue: 300, currencyOrders: 2 },
      { day: "2026-12-26", revenue: 0, currencyOrders: 0 },
    ],
    checkoutsFrom: null,
  };

  it("has every day once, with zeros for quiet days and null where there is no figure", () => {
    expect(trendPoints(base)).toEqual([
      { day: "2026-12-25", visits: 10, checkouts: 5, conversion: 0.2, aov: 150 },
      { day: "2026-12-26", visits: 0, checkouts: 0, conversion: null, aov: null },
      { day: "2026-12-27", visits: 4, checkouts: 0, conversion: 0, aov: null },
    ]);
  });

  it("has no visits or conversion when visits couldn't be read", () => {
    const points = trendPoints({ ...base, visits: null });
    expect(points.every((p) => p.visits === null && p.conversion === null)).toBe(true);
    expect(points[0]!.checkouts).toBe(5);
  });

  it("leaves out checkouts of days whose uncompleted ones were deleted", () => {
    const points = trendPoints({ ...base, checkoutsFrom: "2026-12-26" });
    expect(points.map((p) => p.checkouts)).toEqual([null, 0, 0]);
  });
});
