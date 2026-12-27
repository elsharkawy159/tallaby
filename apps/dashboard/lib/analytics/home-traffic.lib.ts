import { addDays } from "./cairo-days.lib";
import { STORE_ID_DIMENSION } from "./store-views.lib";

/** The Cairo days a report covers, both included, and how many that is. */
export type TrafficPeriod = { start: string; end: string; days: number };

/**
 * Store-website traffic for the dashboard home (visits, conversion, traffic
 * sources), read from the same GA4 property as Store views (SA-01). Pure:
 * request bodies and parsing. Visits are GA4 sessions of the seller's stores.
 */

/** GA4 filter on one or more of the seller's (already checked) store ids. */
function storeFilter(storeIds: string[]) {
  return {
    filter: {
      fieldName: STORE_ID_DIMENSION,
      inListFilter: { values: storeIds, caseSensitive: true },
    },
  };
}

/** Daily sessions of the period, plus the period of the same length right before it. */
export function homeVisitsReportBody(storeIds: string[], period: TrafficPeriod) {
  return {
    dateRanges: [
      { startDate: period.start, endDate: period.end, name: "current" },
      { startDate: addDays(period.start, -period.days), endDate: addDays(period.start, -1), name: "previous" },
    ],
    dimensions: [{ name: "date" }],
    metrics: [{ name: "sessions" }],
    dimensionFilter: storeFilter(storeIds),
    limit: 1000,
  };
}

/** Sessions per traffic source over the period. */
export function homeSourcesReportBody(storeIds: string[], period: TrafficPeriod) {
  return {
    dateRanges: [{ startDate: period.start, endDate: period.end }],
    dimensions: [{ name: "sessionSource" }],
    metrics: [{ name: "sessions" }],
    dimensionFilter: storeFilter(storeIds),
    orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
    limit: 50,
  };
}

type Ga4Row = { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] };
type Ga4Response = { rows?: Ga4Row[] };

const toInt = (value: string | undefined) => {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** `daily` holds the current period's days that had visits, oldest first. */
export type HomeVisits = { visits: number; previousVisits: number; daily: { day: string; visits: number }[] };

/** GA4's `20261228` as `2026-12-28`. */
const ga4Day = (value: string) => `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;

/** The two period totals, and the current period day by day. */
export function parseHomeVisits(json: unknown): HomeVisits {
  let visits = 0;
  let previousVisits = 0;
  const daily: HomeVisits["daily"] = [];
  for (const row of (json as Ga4Response | null)?.rows ?? []) {
    const range = row.dimensionValues?.[1]?.value;
    const sessions = toInt(row.metricValues?.[0]?.value);
    if (range === "previous") {
      previousVisits += sessions;
      continue;
    }
    visits += sessions;
    const date = row.dimensionValues?.[0]?.value ?? "";
    if (sessions > 0 && /^\d{8}$/.test(date)) daily.push({ day: ga4Day(date), visits: sessions });
  }
  daily.sort((a, b) => a.day.localeCompare(b.day));
  return { visits, previousVisits, daily };
}

/** Known platforms get one row each whatever the referrer host (l.instagram.com, m.facebook.com…). */
export const TRAFFIC_PLATFORMS = ["instagram", "facebook", "tiktok", "google", "whatsapp", "youtube", "direct"] as const;
export type TrafficPlatform = (typeof TRAFFIC_PLATFORMS)[number];

export function trafficPlatform(source: string): TrafficPlatform | null {
  const s = source.trim().toLowerCase();
  if (!s || s === "(direct)" || s === "(none)") return "direct";
  if (/instagram|^ig$/.test(s)) return "instagram";
  if (/facebook|^fb$|^m\.me$|messenger/.test(s)) return "facebook";
  if (/tiktok/.test(s)) return "tiktok";
  if (/google/.test(s)) return "google";
  if (/whatsapp|^wa\.me$/.test(s)) return "whatsapp";
  if (/youtube|youtu\.be/.test(s)) return "youtube";
  return null;
}

export type TrafficSource = {
  /** A known platform, or null for any other site (shown by its host name). */
  platform: TrafficPlatform | null;
  label: string;
  sessions: number;
};

/** Groups GA4 sources into platforms and returns the biggest `limit` (others are dropped). */
export function parseHomeSources(json: unknown, limit = 5): TrafficSource[] {
  const grouped = new Map<string, TrafficSource>();
  for (const row of (json as Ga4Response | null)?.rows ?? []) {
    const source = row.dimensionValues?.[0]?.value ?? "";
    const sessions = toInt(row.metricValues?.[0]?.value);
    if (!sessions || source === "(not set)") continue;
    const platform = trafficPlatform(source);
    const key = platform ?? source.toLowerCase();
    const entry = grouped.get(key) ?? { platform, label: platform ?? source, sessions: 0 };
    entry.sessions += sessions;
    grouped.set(key, entry);
  }
  return [...grouped.values()].sort((a, b) => b.sessions - a.sessions).slice(0, limit);
}
