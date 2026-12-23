/**
 * The home page's stats strip (2026-11-25): platform figures, all real (owner, 2026-12-23: the
 * stores figure is the real count, no multiplier; the products cell became the GMV, the order
 * value placed on storefronts). Figures are rounded DOWN to a round step, because the cell reads
 * "N+" (more than N), so a rounded figure never claims more than the truth.
 * A figure under its floor is too small to show and gives `null`, so the strip shows a
 * non-number fact in its place.
 */

export type PlatformCounts = { stores: number; gmv: number; orders: number };
export type PlatformStats = { stores: number | null; gmv: number | null; orders: number | null };

/** Below these, the figure isn't shown. Stores: any real store counts. GMV is in EGP. */
export const STAT_FLOORS: PlatformCounts = { stores: 1, gmv: 10_000, orders: 1000 };

/**
 * Rounds down to a round step: exact under 10, steps of 10 under 100, 50 under 1,000
 * (251 → 250), 100 under 10,000 (1,155 → 1,100) and 1,000 from there (12,345 → 12,000).
 * Not a finite positive number → 0.
 */
export function roundDownStat(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const n = Math.floor(value);
  if (n < 10) return n;
  const step = n < 100 ? 10 : n < 1000 ? 50 : n < 10_000 ? 100 : 1000;
  return Math.floor(n / step) * step;
}

/**
 * Rounds up to a round step (owner, 2026-11-25: "250, 300, 350, 400 … round
 * up"): steps of 10 under 100, 50 under 1,000 (230 → 250, 251 → 300), 100
 * under 10,000 (1,155 → 1,200) and 1,000 from there (12,345 → 13,000). An
 * exact step stays as it is. Not a finite positive number → 0.
 * Only for catalog facts (templates, apps), never for platform activity.
 */
export function roundUpStat(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const n = Math.ceil(value);
  const step = n < 100 ? 10 : n < 1000 ? 50 : n < 10_000 ? 100 : 1000;
  return Math.ceil(n / step) * step;
}

/** The figure to show for one count, or null when it is under its floor. */
export function statFigure(count: number, floor: number): number | null {
  if (!Number.isFinite(count) || count < floor) return null;
  return roundDownStat(count);
}

/**
 * Money, rounded down to two significant figures so a compact cell stays exact:
 * 1,234,567 → 1,200,000; 87,345 → 87,000; 9,876 → 9,800.
 */
export function roundDownMoney(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const n = Math.floor(value);
  const magnitude = 10 ** Math.max(0, String(n).length - 2);
  return Math.floor(n / magnitude) * magnitude;
}

export function toPlatformStats(counts: PlatformCounts | null): PlatformStats {
  if (!counts) return { stores: null, gmv: null, orders: null };
  return {
    stores: statFigure(counts.stores, STAT_FLOORS.stores),
    gmv: Number.isFinite(counts.gmv) && counts.gmv >= STAT_FLOORS.gmv ? roundDownMoney(counts.gmv) : null,
    orders: statFigure(counts.orders, STAT_FLOORS.orders),
  };
}

/** "1,000+" in English, "+1,000" in Arabic (read as "more than"). Latin digits in both. */
export function formatStat(value: number, locale: string): string {
  const digits = new Intl.NumberFormat("en-US").format(value);
  return locale === "ar" ? `+${digits}` : `${digits}+`;
}

/** The same for money, compact: 1,200,000 → "1.2M+" / "+1.2M", 87,000 → "87K+". */
export function formatMoneyStat(value: number, locale: string): string {
  const compact = (n: number, unit: string) => `${Number(n.toFixed(1))}${unit}`;
  const figure = value >= 1_000_000 ? compact(value / 1_000_000, "M") : value >= 1000 ? compact(value / 1000, "K") : String(Math.round(value));
  return locale === "ar" ? `+${figure}` : `${figure}+`;
}

/** Tallaby's launch day (Africa/Cairo), the start of the stores cell's period. */
export const TALLABY_LAUNCH_DATE = { year: 2026, month: 11, day: 11 } as const;

const cairoDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

/**
 * Whole calendar months from the launch day to `now`'s date in Africa/Cairo,
 * rounded down (2026-12-10 → 0, 2026-12-11 → 1, 2027-01-11 → 2), and never
 * under 1, so the stores cell reads "in the past month" until two full months.
 * An invalid date gives 1.
 */
export function monthsSinceLaunch(now: Date): number {
  if (Number.isNaN(now.getTime())) return 1;
  const parts = cairoDate.formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  let months = (part("year") - TALLABY_LAUNCH_DATE.year) * 12 + (part("month") - TALLABY_LAUNCH_DATE.month);
  if (part("day") < TALLABY_LAUNCH_DATE.day) months -= 1;
  return Number.isFinite(months) ? Math.max(1, months) : 1;
}
