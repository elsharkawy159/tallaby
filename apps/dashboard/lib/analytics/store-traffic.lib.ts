import { addDays } from "./cairo-days.lib";
import { STORE_ID_DIMENSION } from "./store-views.lib";
import type { TrafficPeriod } from "./home-traffic.lib";

/**
 * One store's website traffic day by day, with the period of the same length right before it, for
 * Reports (ROADMAP.md F-197). Pure: the GA4 request and its response. Visits are sessions, views are
 * pages opened, visitors are different people.
 */

export type TrafficNumbers = { visits: number; views: number; visitors: number };
export type TrafficDay = TrafficNumbers & { day: string };
export type StoreTraffic = {
  /** Only the days that had a visit, in both lists. */
  days: TrafficDay[];
  previousDays: TrafficDay[];
  totals: TrafficNumbers;
  previousTotals: TrafficNumbers;
  /** ISO time the numbers were read from GA4. */
  fetchedAt: string;
};

export function storeTrafficReportBody(storeId: string, period: TrafficPeriod) {
  return {
    dateRanges: [
      { startDate: period.start, endDate: period.end, name: "current" },
      { startDate: addDays(period.start, -period.days), endDate: addDays(period.start, -1), name: "previous" },
    ],
    dimensions: [{ name: "date" }],
    metrics: [{ name: "sessions" }, { name: "screenPageViews" }, { name: "activeUsers" }],
    dimensionFilter: {
      filter: { fieldName: STORE_ID_DIMENSION, stringFilter: { matchType: "EXACT", value: storeId } },
    },
    metricAggregations: ["TOTAL"],
    limit: 1000,
  };
}

type Ga4Row = { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] };
type Ga4Response = { rows?: Ga4Row[]; totals?: Ga4Row[] };

const toInt = (value: string | undefined) => {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const numbersOf = (row: Ga4Row | undefined): TrafficNumbers => ({
  visits: toInt(row?.metricValues?.[0]?.value),
  views: toInt(row?.metricValues?.[1]?.value),
  visitors: toInt(row?.metricValues?.[2]?.value),
});

/** Without GA4's own total: visitors are the busiest day's, as adding days would count a returning visitor twice. */
const totalOf = (days: TrafficDay[]): TrafficNumbers => ({
  visits: days.reduce((sum, d) => sum + d.visits, 0),
  views: days.reduce((sum, d) => sum + d.views, 0),
  visitors: Math.max(0, ...days.map((d) => d.visitors)),
});

export function parseStoreTraffic(json: unknown, fetchedAt: string): StoreTraffic {
  const response = (json ?? {}) as Ga4Response;
  const read = (range: "current" | "previous") => {
    const inRange = (row: Ga4Row) => row.dimensionValues?.at(-1)?.value === range;
    const days = (response.rows ?? [])
      .filter(inRange)
      .flatMap((row): TrafficDay[] => {
        const raw = row.dimensionValues?.[0]?.value ?? "";
        return /^\d{8}$/.test(raw) ? [{ day: `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`, ...numbersOf(row) }] : [];
      })
      .sort((a, b) => a.day.localeCompare(b.day));
    const total = response.totals?.find(inRange);
    return { days, totals: total ? numbersOf(total) : totalOf(days) };
  };
  const current = read("current");
  const previous = read("previous");
  return { days: current.days, previousDays: previous.days, totals: current.totals, previousTotals: previous.totals, fetchedAt };
}
