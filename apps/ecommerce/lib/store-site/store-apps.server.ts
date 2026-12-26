import { cacheProfiles, createCachedQuery, storeTags } from "@workspace/cache";
import { logServerError } from "@workspace/db/log";
import { isStoreAppActive } from "@workspace/lib/billing/apps";
import { COUNTDOWN_BAR_APP } from "@workspace/lib/stores/countdown-bar";
import { TRUST_BADGES_APP } from "@workspace/lib/stores/trust-badges";

/**
 * Whether the store has these storefront apps installed (a live
 * `store_app_installs` row), as whatsapp-button.server.ts: cached per seller
 * and store, and the dashboard's install and remove purge the store's
 * integrations tag (`afterAppChange`). The store comes from the request host.
 * False when a read fails: a widget never breaks a page.
 */

const cachedTrustBadges = createCachedQuery({
  name: "storefront:trust-badges:v1",
  ttl: cacheProfiles.listing,
  tags: (sellerId: string, storeId: string) => [storeTags.integrations(sellerId, storeId)],
  query: (sellerId: string, storeId: string) => isStoreAppActive(sellerId, storeId, TRUST_BADGES_APP),
});

/** The end date is part of the key and checked here, so an ended bar leaves the page's HTML within the cache time (the browser hides it on the second). */
const cachedCountdownBar = createCachedQuery({
  name: "storefront:countdown-bar:v1",
  ttl: cacheProfiles.listing,
  tags: (sellerId: string, storeId: string, _endsAt: string) => [storeTags.integrations(sellerId, storeId)],
  query: async (sellerId: string, storeId: string, endsAt: string) =>
    Date.parse(endsAt) > Date.now() && (await isStoreAppActive(sellerId, storeId, COUNTDOWN_BAR_APP)),
});

async function orFalse(read: Promise<boolean>, app: string, sellerId: string, storeId: string): Promise<boolean> {
  try {
    return await read;
  } catch (error) {
    logServerError("integration", "storefront app read failed", { sellerId, storeId, app }, error);
    return false;
  }
}

export const storeHasTrustBadges = (sellerId: string, storeId: string): Promise<boolean> =>
  orFalse(cachedTrustBadges(sellerId, storeId), TRUST_BADGES_APP, sellerId, storeId);

export const storeCountdownBarRuns = (sellerId: string, storeId: string, endsAt: string): Promise<boolean> =>
  orFalse(cachedCountdownBar(sellerId, storeId, endsAt), COUNTDOWN_BAR_APP, sellerId, storeId);
