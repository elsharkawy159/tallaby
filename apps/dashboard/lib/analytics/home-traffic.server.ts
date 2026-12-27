import { createCachedQuery, storeTags } from "@workspace/cache";
import { logServerError } from "@workspace/db/log";
import { daysBetween } from "./cairo-days.lib";
import { STORE_VIEWS_TTL_SECONDS } from "./store-views.lib";
import { isStoreViewsConfigured, runGa4Report } from "./store-views.server";
import {
  homeSourcesReportBody,
  homeVisitsReportBody,
  parseHomeSources,
  parseHomeVisits,
  type HomeVisits,
  type TrafficPeriod,
  type TrafficSource,
} from "./home-traffic.lib";

/**
 * Store-website visits and traffic sources for the dashboard home. Callers
 * pass store ids that already belong to the session's seller.
 */

export type HomeTraffic = HomeVisits & { sources: TrafficSource[] };

async function fetchHomeTraffic(storeIds: string[], period: TrafficPeriod): Promise<HomeTraffic> {
  const [visits, sources] = await Promise.all([
    runGa4Report(homeVisitsReportBody(storeIds, period)),
    runGa4Report(homeSourcesReportBody(storeIds, period)),
  ]);
  return {
    ...parseHomeVisits(visits),
    sources: parseHomeSources(sources),
  };
}

/** 5 minutes per seller + stores + period; Store views › Refresh purges a store's tag. */
const getCachedHomeTraffic = createCachedQuery({
  // v2: the cached shape gained daily.
  name: "dashboard:home-traffic:v2",
  ttl: STORE_VIEWS_TTL_SECONDS,
  tags: (sellerId: string, storeIds: string[], _start: string, _end: string) => storeIds.map((id) => storeTags.views(sellerId, id)),
  query: (_sellerId: string, storeIds: string[], start: string, end: string) =>
    fetchHomeTraffic(storeIds, { start, end, days: daysBetween(start, end) + 1 }),
});

/** Null when GA4 is not set up, there are no stores, or GA4 failed (never cached). */
export async function getHomeTraffic(sellerId: string, storeIds: string[], period: TrafficPeriod): Promise<HomeTraffic | null> {
  if (!isStoreViewsConfigured() || storeIds.length === 0) return null;
  try {
    return await getCachedHomeTraffic(sellerId, [...storeIds].sort(), period.start, period.end);
  } catch (error) {
    logServerError("integration", "home traffic load failed", { stores: storeIds.length, days: period.days }, error);
    return null;
  }
}
