import { addDays } from "@/lib/analytics/cairo-days.lib";

/**
 * Home › store activity and daily trends: pure helpers shared by the server
 * sections, the chart and their tests. No server imports here.
 */

/** part ÷ whole in 0..1, or null when there is nothing to divide by. */
export function share(part: number, whole: number): number | null {
  return whole > 0 ? Math.min(1, Math.max(0, part / whole)) : null;
}

/**
 * Checkouts that were not completed are deleted `retentionDays` after they start. Returns the first
 * day that is still complete when the period starts before it, else null (the whole period is there).
 */
export function firstKeptDay(periodStart: string, today: string, retentionDays: number): string | null {
  const first = addDays(today, -(retentionDays - 1));
  return periodStart < first ? first : null;
}

export const TREND_METRICS = ["visits", "checkouts", "conversion", "aov"] as const;
export type TrendMetric = (typeof TREND_METRICS)[number];

/** One day of the trends chart; null = no figure for that day (never drawn as 0). */
export type TrendPoint = { day: string } & Record<TrendMetric, number | null>;

export type TrendInput = {
  start: string;
  days: number;
  /** Null when visits couldn't be read. */
  visits: { day: string; visits: number }[] | null;
  activity: { day: string; checkouts: number; orders: number }[];
  sales: { day: string; revenue: number; currencyOrders: number }[];
  /** From firstKeptDay(): earlier days have no full checkout count. */
  checkoutsFrom: string | null;
};

const byDay = <T extends { day: string }>(rows: T[]) => new Map(rows.map((row) => [row.day, row]));

/** Every day of the period, oldest first, with the four figures. */
export function trendPoints(input: TrendInput): TrendPoint[] {
  const visits = input.visits && byDay(input.visits);
  const activity = byDay(input.activity);
  const sales = byDay(input.sales);

  return Array.from({ length: input.days }, (_, i) => {
    const day = addDays(input.start, i);
    const dayVisits = visits ? (visits.get(day)?.visits ?? 0) : null;
    const dayActivity = activity.get(day);
    const daySales = sales.get(day);
    return {
      day,
      visits: dayVisits,
      checkouts: input.checkoutsFrom && day < input.checkoutsFrom ? null : (dayActivity?.checkouts ?? 0),
      conversion: dayVisits === null ? null : share(dayActivity?.orders ?? 0, dayVisits),
      aov: daySales && daySales.currencyOrders > 0 ? daySales.revenue / daySales.currencyOrders : null,
    };
  });
}
