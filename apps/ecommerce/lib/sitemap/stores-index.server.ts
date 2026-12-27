import { cacheProfiles, createCachedQuery, marketingStoreTags } from "@workspace/cache";
import { db, sql } from "@workspace/db";
import { products } from "@workspace/db/schema";
import { souqActivatedSellerSql } from "@workspace/lib/souq/sql";
import { productInStoreOf } from "@workspace/lib/stores/scope/server";
import type { IndexedStore } from "./stores-index.lib";

/** The most sitemaps one index file may list (sitemaps.org, Google). */
const MAX_SITEMAPS_PER_INDEX = 50_000;

/**
 * The stores Google should visit: live, open to search engines, with something
 * to sell (as `isStorefrontIndexable`), and whose seller topped up. A trial
 * store is left out: it may go offline before Google comes. So is a store on
 * its own domain, which the `mytallaby.com` property doesn't cover.
 */
export async function readIndexedStores(catalogSplit: boolean): Promise<IndexedStore[]> {
  const rows = await db.execute(sql`
    SELECT st.subdomain,
      to_char(GREATEST(pc.changed_at, rev.created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS last_modified
    FROM stores st
    JOIN sellers s ON s.id = st.seller_id
    LEFT JOIN store_site_revisions rev ON rev.id = st.published_revision_id
    CROSS JOIN LATERAL (
      SELECT count(*) AS product_count, max(${products.updatedAt}) AS changed_at FROM ${products}
      WHERE ${products.status} = 'active'
        AND ${products.deletedAt} IS NULL
        AND ${productInStoreOf(sql`st.id`, { catalogSplit })}
    ) pc
    WHERE st.deleted_at IS NULL
      AND st.status = 'active'
      AND st.site_status = 'published'
      AND s.status = 'approved'
      AND (st.seo -> 'indexing') IS DISTINCT FROM 'false'::jsonb
      AND st.subdomain <> ''
      AND pc.product_count > 0
      AND ${souqActivatedSellerSql(sql`st.seller_id`)}
      AND NOT EXISTS (SELECT 1 FROM seller_custom_domains d WHERE d.store_id = st.id AND d.status = 'active')
    ORDER BY st.created_at, st.id
    LIMIT ${MAX_SITEMAPS_PER_INDEX}
  `);
  return ([...rows] as { subdomain: string; last_modified: string | null }[]).map((row) => ({
    subdomain: row.subdomain,
    lastModified: row.last_modified,
  }));
}

/** Public addresses of every seller's stores, so the key holds no seller id. */
export const getIndexedStores = createCachedQuery<[catalogSplit: boolean], IndexedStore[]>({
  name: "stores-sitemap-index",
  ttl: cacheProfiles.listing,
  tags: () => [marketingStoreTags.directory()],
  query: readIndexedStores,
});
