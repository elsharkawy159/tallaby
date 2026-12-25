/**
 * Store settings › Tallaby Souq (docs/plans/souq-marketplace.md §8, D8; ROADMAP.md
 * F-118f): the seller's view of one store on Souq and the per-product switch.
 *
 * Every function takes the seller id and the store id the caller already
 * checked against the session (CLAUDE.md rule 5) and filters on both again in
 * SQL: only that store's own products are read or changed. The seller's writes
 * touch `hidden_by = 'seller'` rows only; an Admin hide is never removed or
 * replaced here. Nothing is cached (the page shows the seller's own live data).
 * Builders are exported for the unit tests; every value is a bound parameter.
 */
import type { SQL } from "drizzle-orm";
import { db, sql } from "@workspace/db";
import { escapeLikePattern } from "./souq-search.lib";
import { refreshSouqListingAfterShow } from "./souq-snapshot.server";
import { souqActivatedSellerSql, souqAdultHeavyStoreSql, souqContentFlagSql } from "./souq-sql.server";
import { souqProductGap, souqStoreEligibility, type SouqProductGap, type SouqStoreEligibility } from "./souq-seller.lib";

type Row = Record<string, unknown>;

async function rows(query: SQL): Promise<Row[]> {
  return Array.from((await db.execute(query)) as Iterable<Row>);
}

export type SouqExclusionTables = { products: boolean; stores: boolean };

/** Whether migration 0195's tables exist. Read fresh: the page and its actions depend on it. */
export async function getSouqExclusionTables(): Promise<SouqExclusionTables> {
  const [row] = await rows(sql`SELECT
    to_regclass('public.souq_product_exclusions') IS NOT NULL AS products,
    to_regclass('public.souq_store_exclusions') IS NOT NULL AS stores`);
  return { products: row?.products === true, stores: row?.stores === true };
}

/** The store's facts for `souqStoreEligibility`, the same conditions as `souqListedProductsCte`. */
export function souqStoreFactsSql(input: { sellerId: string; storeId: string; storeTable: boolean }): SQL {
  const hidden = input.storeTable
    ? sql`EXISTS (SELECT 1 FROM souq_store_exclusions sx WHERE sx.store_id = s.id)`
    : sql`false`;
  return sql`SELECT s.status AS store_status, s.site_status, COALESCE(s.settings->>'currency', 'EGP') AS currency,
      se.status AS seller_status,
      ${souqActivatedSellerSql(sql.raw("s.seller_id"))} AS activated,
      ${hidden} AS hidden_by_admin,
      ${souqAdultHeavyStoreSql(sql.raw("s.id"))} AS adult_heavy
    FROM stores s
    JOIN sellers se ON se.id = s.seller_id
    WHERE s.id = ${input.storeId} AND s.seller_id = ${input.sellerId} AND s.deleted_at IS NULL`;
}

export async function getSouqStoreEligibility(input: {
  sellerId: string;
  storeId: string;
  tables: SouqExclusionTables;
}): Promise<SouqStoreEligibility | null> {
  const [row] = await rows(souqStoreFactsSql({ sellerId: input.sellerId, storeId: input.storeId, storeTable: input.tables.stores }));
  if (!row) return null;
  return souqStoreEligibility({
    storeStatus: String(row.store_status ?? ""),
    siteStatus: String(row.site_status ?? ""),
    currency: String(row.currency ?? "EGP"),
    sellerStatus: String(row.seller_status ?? ""),
    activated: row.activated === true,
    hiddenByAdmin: row.hidden_by_admin === true,
    adultHeavy: row.adult_heavy === true,
  });
}

/** The store's active products (what Souq can list), optionally matching a title or SKU. */
function storeProductsWhere(input: { sellerId: string; storeId: string; q?: string | null }): SQL {
  const q = input.q?.trim();
  const search = q
    ? sql`AND (
        p.sku ILIKE ${`%${escapeLikePattern(q)}%`}
        OR EXISTS (
          SELECT 1 FROM product_translations t
          WHERE t.product_id = p.id AND t.title ILIKE ${`%${escapeLikePattern(q)}%`}
        )
      )`
    : sql``;
  return sql`p.seller_id = ${input.sellerId}
    AND p.store_id = ${input.storeId}
    AND p.status = 'active'
    AND p.deleted_at IS NULL
    ${search}`;
}

const idList = (ids: readonly string[]) =>
  sql`(${sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `,
  )})`;

export type SouqSellerProduct = {
  id: string;
  title: string;
  /** First entry of products.images (a storage key or URL). */
  imageKey: string | null;
  /** null = listed; 'seller' = the seller's switch is off; 'admin' = Tallaby hid it. */
  hiddenBy: "seller" | "admin" | null;
  /** Why it can't show even while listed (no photo, no category), else null. */
  gap: SouqProductGap;
  /** The content filter blocks it (F-118j): never on Souq, whatever the switch says. */
  notAllowed: boolean;
};

export type SouqSellerProductPage = {
  items: SouqSellerProduct[];
  /** Products matching the search. */
  total: number;
  /** Over the store's whole active catalog, ignoring the search. `notAllowed`: blocked by the content filter and not hidden by anyone. */
  counts: { all: number; hiddenBySeller: number; hiddenByAdmin: number; notAllowed: number };
};

export function souqSellerProductsSql(input: {
  sellerId: string;
  storeId: string;
  locale: "ar" | "en";
  q?: string | null;
  limit: number;
  offset: number;
}): SQL {
  const other = input.locale === "ar" ? "en" : "ar";
  return sql`SELECT p.id,
      COALESCE(
        (SELECT t.title FROM product_translations t WHERE t.product_id = p.id AND t.locale = ${input.locale} AND t.title <> '' ORDER BY t.created_at DESC NULLS LAST, t.id LIMIT 1),
        (SELECT t.title FROM product_translations t WHERE t.product_id = p.id AND t.locale = ${other} AND t.title <> '' ORDER BY t.created_at DESC NULLS LAST, t.id LIMIT 1)
      ) AS title,
      btrim(CASE jsonb_typeof(p.images->0) WHEN 'string' THEN p.images->>0 WHEN 'object' THEN p.images->0->>'url' END) AS image_key,
      (jsonb_typeof(p.images) = 'array' AND jsonb_array_length(p.images) > 0) AS has_image,
      (p.category_id IS NOT NULL) AS has_category,
      (${souqContentFlagSql({ id: sql.raw("p.id"), categoryId: sql.raw("p.category_id") })} IS NOT NULL) AS not_allowed,
      x.hidden_by,
      count(*) OVER () AS total
    FROM products p
    LEFT JOIN souq_product_exclusions x ON x.store_id = p.store_id AND x.product_id = p.id
    WHERE ${storeProductsWhere(input)}
    ORDER BY p.created_at DESC NULLS LAST, p.id ASC
    LIMIT ${input.limit} OFFSET ${input.offset}`;
}

export function souqSellerCountsSql(input: { sellerId: string; storeId: string }): SQL {
  return sql`SELECT count(*) AS all_count,
      count(*) FILTER (WHERE x.hidden_by = 'seller') AS seller_count,
      count(*) FILTER (WHERE x.hidden_by = 'admin') AS admin_count,
      count(*) FILTER (WHERE x.hidden_by IS NULL AND cfx.flag IS NOT NULL) AS not_allowed_count
    FROM products p
    LEFT JOIN souq_product_exclusions x ON x.store_id = p.store_id AND x.product_id = p.id
    CROSS JOIN LATERAL (SELECT ${souqContentFlagSql({ id: sql.raw("p.id"), categoryId: sql.raw("p.category_id") })} AS flag) cfx
    WHERE ${storeProductsWhere(input)}`;
}

const int = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
};

/** One page of the store's products with their Souq state. Needs `souq_product_exclusions`. */
export async function listSouqSellerProducts(input: {
  sellerId: string;
  storeId: string;
  locale: "ar" | "en";
  q?: string | null;
  page: number;
  pageSize: number;
}): Promise<SouqSellerProductPage> {
  const page = Math.max(1, Math.trunc(input.page) || 1);
  const [found, [counts]] = await Promise.all([
    rows(souqSellerProductsSql({ ...input, limit: input.pageSize, offset: (page - 1) * input.pageSize })),
    rows(souqSellerCountsSql(input)),
  ]);
  let total = int(found[0]?.total);
  if (found.length === 0 && page > 1) {
    // Past the last page: the total still comes from the first row of page 1's query.
    const [first] = await rows(souqSellerProductsSql({ ...input, limit: 1, offset: 0 }));
    total = int(first?.total);
  }
  return {
    items: found.map((row) => {
      const hiddenBy = row.hidden_by === "seller" || row.hidden_by === "admin" ? row.hidden_by : null;
      const imageKey = typeof row.image_key === "string" && row.image_key !== "" ? row.image_key : null;
      return {
        id: String(row.id),
        title: typeof row.title === "string" ? row.title : "",
        imageKey,
        hiddenBy,
        gap: souqProductGap({ hasImage: row.has_image === true, hasCategory: row.has_category === true }),
        notAllowed: row.not_allowed === true,
      };
    }),
    total,
    counts: {
      all: int(counts?.all_count),
      hiddenBySeller: int(counts?.seller_count),
      hiddenByAdmin: int(counts?.admin_count),
      notAllowed: int(counts?.not_allowed_count),
    },
  };
}

/** Which products a bulk change names: ids (≤ SOUQ_SELLER_MAX_IDS, checked by the caller), or every match of a search. */
export type SouqSellerTarget = { ids: readonly string[] } | { all: true; q?: string | null };

function targetSql(target: SouqSellerTarget): SQL {
  return "ids" in target ? sql`AND p.id IN ${idList(target.ids)}` : sql``;
}

/** Hide (seller switch off): adds a `seller` row; an existing row (an Admin hide included) is left as it is. */
export function souqSellerHideSql(input: { sellerId: string; storeId: string; target: SouqSellerTarget }): SQL {
  const q = "all" in input.target ? input.target.q : null;
  return sql`INSERT INTO souq_product_exclusions (seller_id, store_id, product_id, hidden_by)
    SELECT p.seller_id, p.store_id, p.id, 'seller'
    FROM products p
    WHERE ${storeProductsWhere({ sellerId: input.sellerId, storeId: input.storeId, q })}
      ${targetSql(input.target)}
    ON CONFLICT (store_id, product_id) DO NOTHING
    RETURNING product_id`;
}

/** List again (seller switch on): removes the seller's own rows only, never an Admin hide. */
export function souqSellerShowSql(input: { sellerId: string; storeId: string; target: SouqSellerTarget }): SQL {
  const q = "all" in input.target ? input.target.q : null;
  return sql`DELETE FROM souq_product_exclusions x
    USING products p
    WHERE x.product_id = p.id
      AND x.store_id = ${input.storeId}
      AND x.seller_id = ${input.sellerId}
      AND x.hidden_by = 'seller'
      AND ${storeProductsWhere({ sellerId: input.sellerId, storeId: input.storeId, q })}
      ${targetSql(input.target)}
    RETURNING x.product_id`;
}

/** Turns the switch on or off for the target products; returns how many rows changed. */
export async function setSouqProductsListed(input: {
  sellerId: string;
  storeId: string;
  listed: boolean;
  target: SouqSellerTarget;
}): Promise<number> {
  if ("ids" in input.target && input.target.ids.length === 0) return 0;
  const query = input.listed ? souqSellerShowSql(input) : souqSellerHideSql(input);
  const changed = (await rows(query)).length;
  // Hiding works at once (the catalog checks hides live); showing again needs the product back in the list.
  if (input.listed && changed > 0) await refreshSouqListingAfterShow();
  return changed;
}
