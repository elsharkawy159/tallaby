import { createCachedQuery, storeTags } from "@workspace/cache";
import { logServerError } from "@workspace/db/log";
import { daysBetween } from "./cairo-days.lib";
import type { TrafficPeriod } from "./home-traffic.lib";
import { parseStoreTraffic, storeTrafficReportBody, type StoreTraffic } from "./store-traffic.lib";
import { STORE_VIEWS_TTL_SECONDS } from "./store-views.lib";
import { isStoreViewsConfigured, runGa4Report } from "./store-views.server";

/** 5 minutes per seller + store + period; Statistics › Refresh purges the store's tag. */
const getCachedStoreTraffic = createCachedQuery({
  name: "dashboard:store-traffic:v1",
  ttl: STORE_VIEWS_TTL_SECONDS,
  tags: (sellerId: string, storeId: string, _start: string, _end: string) => [storeTags.views(sellerId, storeId)],
  query: async (_sellerId: string, storeId: string, start: string, end: string) =>
    parseStoreTraffic(
      await runGa4Report(storeTrafficReportBody(storeId, { start, end, days: daysBetween(start, end) + 1 })),
      new Date().toISOString(),
    ),
});

/** A store the caller already checked. Null when GA4 is not set up or failed (never cached). */
export async function getStoreTraffic(sellerId: string, storeId: string, period: TrafficPeriod): Promise<StoreTraffic | null> {
  if (!isStoreViewsConfigured()) return null;
  try {
    return await getCachedStoreTraffic(sellerId, storeId, period.start, period.end);
  } catch (error) {
    logServerError("integration", "store traffic load failed", { storeId, days: period.days }, error);
    return null;
  }
}
