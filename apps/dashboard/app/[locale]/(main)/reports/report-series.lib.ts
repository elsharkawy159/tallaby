import type { StoreTraffic, TrafficDay } from "@/lib/analytics/store-traffic.lib";
import { addDays } from "@/lib/analytics/cairo-days.lib";
import { averageOrderPiastres, rate } from "./reports.lib";

/**
 * Reports › the daily lines (ROADMAP.md F-197): one number over a period, next to the period of the
 * same length right before it. Pure. Money comes in as integer piastres and leaves in the store's
 * currency, for the chart and the CSV.
 */

export type SalesNumbers = {
  revenuePiastres: number;
  orders: number;
  /** Orders placed on the website, not added by hand: the ones a visit can turn into. */
  webOrders: number;
  units: number;
};
export type SalesDay = SalesNumbers & { day: string };
/** Days with no sale are left out. Totals count an order once, even when its items were added on two days. */
export type DailySales = { days: SalesDay[]; previousDays: SalesDay[]; totals: SalesNumbers; previousTotals: SalesNumbers };

export const NO_SALES: SalesNumbers = { revenuePiastres: 0, orders: 0, webOrders: 0, units: 0 };
export const EMPTY_SALES: DailySales = { days: [], previousDays: [], totals: NO_SALES, previousTotals: NO_SALES };

export const SALES_METRICS = ["sales", "orders", "aov", "units"] as const;
export const TRAFFIC_METRICS = ["visits", "conversion", "views", "visitors"] as const;
export const REPORT_METRICS = [...SALES_METRICS, ...TRAFFIC_METRICS] as const;
export type ReportMetric = (typeof REPORT_METRICS)[number];
export type MetricKind = "money" | "count" | "percent";

export const metricKind = (metric: ReportMetric): MetricKind =>
  metric === "sales" || metric === "aov" ? "money" : metric === "conversion" ? "percent" : "count";

/** True for a number that comes from the visits counter. Conversion needs the orders too. */
export const needsTraffic = (metric: ReportMetric) => (TRAFFIC_METRICS as readonly string[]).includes(metric);
export const needsSales = (metric: ReportMetric) => metric === "conversion" || (SALES_METRICS as readonly string[]).includes(metric);

/** The metric the URL asks for, when this seller may see it; else the first one they may. */
export function parseMetric(value: string | string[] | undefined, allowed: readonly ReportMetric[]): ReportMetric {
  const raw = Array.isArray(value) ? value[0] : value;
  return allowed.find((metric) => metric === raw) ?? allowed[0] ?? "visits";
}

type Numbers = SalesNumbers & Pick<TrafficDay, "visits" | "views" | "visitors">;

/** Null where there is nothing to divide by: a gap in the line, never a 0. */
function valueOf(metric: ReportMetric, n: Numbers): number | null {
  switch (metric) {
    case "sales":
      return n.revenuePiastres / 100;
    case "aov": {
      const average = averageOrderPiastres(n.revenuePiastres, n.orders);
      return average === null ? null : average / 100;
    }
    case "conversion":
      return rate(n.webOrders, n.visits);
    default:
      return n[metric];
  }
}

export type MetricPoint = { day: string; value: number | null; previousDay: string; previous: number | null };
export type MetricSeries = { points: MetricPoint[]; total: number | null; previousTotal: number | null };

/** Every day of the period, oldest first, each beside the same day of the period before. */
export function metricSeries(
  metric: ReportMetric,
  period: { start: string; days: number },
  sales: DailySales,
  traffic: Pick<StoreTraffic, "days" | "previousDays" | "totals" | "previousTotals"> | null,
): MetricSeries {
  const noTraffic = { visits: 0, views: 0, visitors: 0 };
  const merge = (salesDays: SalesDay[], trafficDays: TrafficDay[]) => {
    const bySalesDay = new Map(salesDays.map((d) => [d.day, d]));
    const byTrafficDay = new Map(trafficDays.map((d) => [d.day, d]));
    return (day: string) => valueOf(metric, { ...NO_SALES, ...noTraffic, ...bySalesDay.get(day), ...byTrafficDay.get(day) });
  };
  const current = merge(sales.days, traffic?.days ?? []);
  const previous = merge(sales.previousDays, traffic?.previousDays ?? []);

  return {
    points: Array.from({ length: period.days }, (_, i) => {
      const day = addDays(period.start, i);
      const previousDay = addDays(day, -period.days);
      return { day, value: current(day), previousDay, previous: previous(previousDay) };
    }),
    total: valueOf(metric, { ...sales.totals, ...(traffic?.totals ?? noTraffic) }),
    previousTotal: valueOf(metric, { ...sales.previousTotals, ...(traffic?.previousTotals ?? noTraffic) }),
  };
}
