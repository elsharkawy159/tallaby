import { describe, expect, it } from "vitest";
import { homeSourcesReportBody, homeVisitsReportBody, parseHomeSources, parseHomeVisits, trafficPlatform } from "./home-traffic.lib";

const row = (dims: string[], value: string) => ({
  dimensionValues: dims.map((v) => ({ value: v })),
  metricValues: [{ value }],
});

describe("homeVisitsReportBody", () => {
  it("asks for the range and the period before it, filtered on the stores", () => {
    const body = homeVisitsReportBody(["a", "b"], { start: "2026-12-17", end: "2026-12-23", days: 7 });
    expect(body.dateRanges).toEqual([
      { startDate: "2026-12-17", endDate: "2026-12-23", name: "current" },
      { startDate: "2026-12-10", endDate: "2026-12-16", name: "previous" },
    ]);
    expect(body.dimensionFilter.filter.inListFilter.values).toEqual(["a", "b"]);
  });
});

describe("homeSourcesReportBody", () => {
  it("covers the same days as the visits", () => {
    const body = homeSourcesReportBody(["a"], { start: "2026-12-01", end: "2026-12-20", days: 20 });
    expect(body.dateRanges).toEqual([{ startDate: "2026-12-01", endDate: "2026-12-20" }]);
  });
});

describe("parseHomeVisits", () => {
  it("adds up each of the two periods, and lists the current one by day", () => {
    const json = {
      rows: [
        row(["20261029", "current"], "6"),
        row(["20261028", "current"], "4"),
        row(["20261020", "previous"], "3"),
        row(["20261021", "previous"], "2"),
      ],
    };
    expect(parseHomeVisits(json)).toEqual({
      visits: 10,
      previousVisits: 5,
      daily: [
        { day: "2026-10-28", visits: 4 },
        { day: "2026-10-29", visits: 6 },
      ],
    });
  });

  it("handles an empty response", () => {
    expect(parseHomeVisits({})).toEqual({ visits: 0, previousVisits: 0, daily: [] });
  });
});

describe("traffic sources", () => {
  it("maps referrer hosts to platforms", () => {
    expect(trafficPlatform("l.instagram.com")).toBe("instagram");
    expect(trafficPlatform("m.facebook.com")).toBe("facebook");
    expect(trafficPlatform("(direct)")).toBe("direct");
    expect(trafficPlatform("google")).toBe("google");
    expect(trafficPlatform("example.com")).toBeNull();
  });

  it("groups, sorts and caps the list", () => {
    const json = {
      rows: [
        row(["instagram.com"], "5"),
        row(["l.instagram.com"], "4"),
        row(["(direct)"], "7"),
        row(["example.com"], "2"),
        row(["(not set)"], "9"),
      ],
    };
    expect(parseHomeSources(json, 2)).toEqual([
      { platform: "instagram", label: "instagram", sessions: 9 },
      { platform: "direct", label: "direct", sessions: 7 },
    ]);
  });
});
