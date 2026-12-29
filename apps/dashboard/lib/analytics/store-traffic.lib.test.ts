import { describe, expect, it } from "vitest";
import { parseStoreTraffic, storeTrafficReportBody } from "./store-traffic.lib";

const row = (dims: string[], metrics: number[]) => ({
  dimensionValues: dims.map((value) => ({ value })),
  metricValues: metrics.map((n) => ({ value: String(n) })),
});

describe("store traffic", () => {
  it("asks for one store only, the period and the one right before it", () => {
    const body = storeTrafficReportBody("store-1", { start: "2026-12-01", end: "2026-12-07", days: 7 });
    expect(body.dateRanges).toEqual([
      { startDate: "2026-12-01", endDate: "2026-12-07", name: "current" },
      { startDate: "2026-11-24", endDate: "2026-11-30", name: "previous" },
    ]);
    expect(body.dimensionFilter.filter.stringFilter).toEqual({ matchType: "EXACT", value: "store-1" });
  });

  it("splits the two periods and takes GA4's own totals, so a returning visitor counts once", () => {
    const traffic = parseStoreTraffic(
      {
        rows: [row(["20261202", "current"], [5, 9, 4]), row(["20261201", "current"], [3, 6, 3]), row(["20261130", "previous"], [2, 2, 2])],
        totals: [row(["RESERVED_TOTAL", "previous"], [2, 2, 2]), row(["RESERVED_TOTAL", "current"], [8, 15, 5])],
      },
      "now",
    );
    expect(traffic.days.map((d) => d.day)).toEqual(["2026-12-01", "2026-12-02"]);
    expect(traffic.totals).toEqual({ visits: 8, views: 15, visitors: 5 });
    expect(traffic.previousTotals.visits).toBe(2);
  });

  it("falls back to the days without totals, and to zeros without rows", () => {
    const rows = [row(["20261202", "current"], [5, 9, 4]), row(["20261201", "current"], [3, 6, 3])];
    expect(parseStoreTraffic({ rows }, "now").totals).toEqual({ visits: 8, views: 15, visitors: 4 });
    expect(parseStoreTraffic(null, "now").totals).toEqual({ visits: 0, views: 0, visitors: 0 });
  });
});
