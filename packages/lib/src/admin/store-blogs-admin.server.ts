/**
 * Admin › Blogs › Stores: the blog posts of every store (ROADMAP.md F-215).
 * Read-only: a post is taken down from its store's page (`adminUnpublishCmsItem`).
 */
import { db, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import type { Queryable } from "./guard.server";
import { ADMIN_LIST_PAGE_SIZE, likePattern } from "./saas.lib";

export const STORE_POST_STATUSES = ["published", "draft", "archived"] as const;
export type StorePostStatus = (typeof STORE_POST_STATUSES)[number];

export type AdminStorePostRow = {
  id: string;
  title: string;
  slug: string;
  status: StorePostStatus;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  storeId: string;
  storeName: string;
  subdomain: string;
  /** The store's own domain, when it works. */
  domain: string | null;
  sellerId: string;
  sellerName: string | null;
  /** Shoppers can open it: the post and the store's website are published. */
  live: boolean;
};

export async function listStorePostsForAdmin(
  input: { q: string | null; status: StorePostStatus | null; page: number },
  q: Queryable = db,
): Promise<{ rows: AdminStorePostRow[]; total: number; stores: number }> {
  const conditions: SQL[] = [sql`c.kind = 'blog'`, sql`st.deleted_at IS NULL`];
  if (input.status) conditions.push(sql`i.status = ${input.status}`);
  if (input.q) {
    const like = likePattern(input.q);
    conditions.push(sql`(i.data->>'title' ILIKE ${like} OR i.slug ILIKE ${like} OR st.name ILIKE ${like} OR st.subdomain ILIKE ${like})`);
  }
  const from = sql`
    FROM cms_items i
    JOIN cms_collections c ON c.id = i.collection_id
    JOIN stores st ON st.id = i.store_id
    JOIN sellers s ON s.id = st.seller_id
    WHERE ${sql.join(conditions, sql` AND `)}`;
  const [rows, [counted]] = await Promise.all([
    // The text of a post can be long: only its title is read.
    q.execute<Record<string, string | boolean | null>>(sql`
      SELECT i.id, coalesce(i.data->>'title', '') AS title, i.slug, i.status,
        i.created_at, i.updated_at, i.published_at,
        st.id AS store_id, st.name AS store_name, st.subdomain, st.seller_id,
        coalesce(nullif(s.display_name, ''), s.business_name) AS seller_name,
        (SELECT d.domain FROM seller_custom_domains d WHERE d.store_id = st.id AND d.status = 'active' ORDER BY d.created_at LIMIT 1) AS domain,
        (i.status = 'published' AND st.status = 'active' AND st.site_status = 'published') AS live
      ${from}
      ORDER BY coalesce(i.published_at, i.created_at) DESC, i.id
      LIMIT ${ADMIN_LIST_PAGE_SIZE} OFFSET ${(Math.max(1, input.page) - 1) * ADMIN_LIST_PAGE_SIZE}
    `),
    q.execute<{ total: number; stores: number }>(sql`SELECT count(*)::int AS total, count(DISTINCT i.store_id)::int AS stores ${from}`),
  ]);
  return {
    rows: [...rows].map((row) => ({
      id: String(row.id),
      title: String(row.title),
      slug: String(row.slug),
      status: row.status as StorePostStatus,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      publishedAt: row.published_at as string | null,
      storeId: String(row.store_id),
      storeName: String(row.store_name),
      subdomain: String(row.subdomain),
      domain: row.domain as string | null,
      sellerId: String(row.seller_id),
      sellerName: row.seller_name as string | null,
      live: row.live === true,
    })),
    total: Number(counted?.total ?? 0),
    stores: Number(counted?.stores ?? 0),
  };
}
