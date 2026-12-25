/**
 * SQL for Tallaby Souq's public catalog (docs/plans/souq-marketplace.md §4, §10).
 * Builders only, no database calls, so the unit tests render them with Drizzle's
 * dialect. Table and alias names are fixed in code; every value from a request
 * (search terms, ids, subdomains, prices) is a bound parameter.
 */
import { sql, type AnyColumn, type SQL } from "drizzle-orm";
import { positiveBalanceEntrySql } from "../billing/billing.lib";
import { customDomainPublicHostRawSql } from "../storefront/custom-domains.server";
import {
  SOUQ_ADULT_CATEGORY_SLUGS,
  SOUQ_ADULT_REGEXES,
  SOUQ_ADULT_STORE_MIN_PERCENT,
  SOUQ_ADULT_STORE_MIN_PRODUCTS,
  SOUQ_RESTRICTED_REGEXES,
} from "./souq-content-filter.lib";
import { escapeLikePattern, souqSearchTerms } from "./souq-search.lib";
import type { SouqQuery, SouqSort } from "./souq.types";

/**
 * Which of migration 0195's tables the catalog reads: `{ products, stores }`
 * as `souqSources` (souq-catalog.server.ts) found them, or `true` / `false` for both / neither.
 * A missing table hides nothing. With `snapshot` (0218's tables exist and are
 * fresh), the listed set comes from the saved ids instead of the full query.
 */
export type SouqExclusions = boolean | { products: boolean; stores: boolean; snapshot?: boolean };

export function souqExclusionTables(exclusions: SouqExclusions): { products: boolean; stores: boolean } {
  return typeof exclusions === "boolean" ? { products: exclusions, stores: exclusions } : exclusions;
}

export type SouqScope = { categoryIds?: string[]; storeId?: string; dealsOnly?: boolean };

/**
 * The seller is activated, in SQL, for every row at once. Mirrors
 * `loadActivationFacts` + `isActivatedByMoney` (billing/order-lock.server.ts) and
 * `isPaidActive` (billing/billing.lib.ts: an active Basic or Pro plan) exactly;
 * a change to either side must change the other. `billing_live` is not read: it is
 * on in production, and while billing is off nobody would be "activated" here.
 */
export function souqActivatedSellerSql(sellerId: AnyColumn | SQL): SQL {
  return sql`(
    EXISTS (SELECT 1 FROM seller_wallet_top_ups act_t WHERE act_t.seller_id = ${sellerId} AND act_t.status = 'succeeded')
    OR EXISTS (SELECT 1 FROM wallet_transactions act_w WHERE act_w.seller_id = ${sellerId} AND act_w.type = 'top_up')
    OR EXISTS (SELECT 1 FROM seller_wallet act_b WHERE act_b.seller_id = ${sellerId} AND act_b.balance > 0)
    OR EXISTS (SELECT 1 FROM wallet_transactions act_u WHERE act_u.seller_id = ${sellerId} AND ${sql.raw(positiveBalanceEntrySql("act_u"))})
    OR EXISTS (
      SELECT 1 FROM sellers act_p
      WHERE act_p.id = ${sellerId} AND act_p.plan IN ('basic', 'pro')
        AND ((act_p.plan_expires_at IS NULL AND act_p.plan_grace_until IS NULL)
          OR GREATEST(act_p.plan_expires_at, act_p.plan_grace_until) > now())
    )
  )`;
}

// Kept in step with normalizeArabicSearch (souq-search.lib.ts): lowercase,
// alef forms to bare alef, teh marbuta to heh, alef maksura to yeh, and
// tashkeel (U+064B–U+065F), superscript alef (U+0670) and tatweel (U+0640) removed.
const NORM_FROM = "أإآٱةى";
const NORM_TO = "ااااهي";
const NORM_STRIP = "[ً-ٰٟـ]";

/** `normalizeArabicSearch` in SQL (constants only, no input). */
export function souqNormalizedSql(expr: SQL): SQL {
  return sql`regexp_replace(translate(lower(${expr}), ${sql.raw(`'${NORM_FROM}'`)}, ${sql.raw(`'${NORM_TO}'`)}), ${sql.raw(`'${NORM_STRIP}'`)}, '', 'g')`;
}

/**
 * Every title of a product (all locales) as one normalized text, whitespace
 * collapsed like `normalizeArabicSearch`, for the content filter (F-118j).
 */
export function souqProductTitlesTextSql(productId: SQL): SQL {
  return sql`(SELECT regexp_replace(${souqNormalizedSql(sql`COALESCE(string_agg(cf_t.title, ' '), '')`)}, '[[:space:]]+', ' ', 'g')
    FROM product_translations cf_t WHERE cf_t.product_id = ${productId})`;
}

// The content filter's regexes and slugs are code constants checked by
// `assertSafeTerms` (Arabic letters, a-z, spaces, no quote), so they are inlined.
const anyRegexSql = (text: SQL, regexes: readonly string[]) =>
  sql`(${sql.join(
    regexes.map((re) => sql`${text} ~ ${sql.raw(`'${re}'`)}`),
    sql` OR `,
  )})`;
const ADULT_SLUGS_SQL = sql.raw(`(${SOUQ_ADULT_CATEGORY_SLUGS.map((slug) => `'${slug}'`).join(", ")})`);

/**
 * The content filter's verdict for one product (souq-content-filter.lib.ts,
 * ROADMAP.md F-118j): `'adult'` (a title term or the adult category),
 * `'restricted'` (alcohol, pork, lingerie) or NULL.
 */
export function souqContentFlagSql(product: { id: SQL; categoryId: SQL }): SQL {
  const text = sql.raw("cf.txt");
  return sql`(SELECT CASE
      WHEN EXISTS (SELECT 1 FROM categories cf_c WHERE cf_c.id = ${product.categoryId} AND cf_c.slug IN ${ADULT_SLUGS_SQL})
        OR ${anyRegexSql(text, SOUQ_ADULT_REGEXES)} THEN 'adult'
      WHEN ${anyRegexSql(text, SOUQ_RESTRICTED_REGEXES)} THEN 'restricted'
    END
    FROM (SELECT ${souqProductTitlesTextSql(product.id)} AS txt) cf)`;
}

/** The store rule (F-118j) on an adult-flagged count and an active product count. */
export function souqAdultHeavySql(adult: SQL, active: SQL): SQL {
  return sql`(${adult} >= ${sql.raw(String(SOUQ_ADULT_STORE_MIN_PRODUCTS))} AND ${adult} * 100 >= ${sql.raw(String(SOUQ_ADULT_STORE_MIN_PERCENT))} * ${active})`;
}

/** Whether a store is hidden by the store rule, counted over its active, non-trashed products. */
export function souqAdultHeavyStoreSql(storeId: SQL): SQL {
  return sql`(SELECT ${souqAdultHeavySql(sql.raw("ah.adult"), sql.raw("ah.active"))}
    FROM (
      SELECT count(*) FILTER (WHERE ah_f.flag = 'adult') AS adult, count(*) AS active
      FROM products ah_p
      CROSS JOIN LATERAL (SELECT ${souqContentFlagSql({ id: sql.raw("ah_p.id"), categoryId: sql.raw("ah_p.category_id") })} AS flag) ah_f
      WHERE ah_p.store_id = ${storeId} AND ah_p.status = 'active' AND ah_p.deleted_at IS NULL
    ) ah)`;
}

const numericOrNull = (text: SQL) => sql`CASE WHEN ${text} ~ '^-?[0-9]+(\\.[0-9]+)?$' THEN (${text})::numeric END`;

/**
 * The price a shopper pays (`final`) and the struck-through price (`list`, only
 * when above `final`). A sale whose `discountEndsAt` has passed is no sale on
 * Souq: `final` becomes the list price and `list` is null.
 */
export function souqPriceSql(price: SQL): { final: SQL; list: SQL } {
  const rawFinal = sql`COALESCE(${numericOrNull(sql`${price}->>'final'`)}, ${numericOrNull(sql`${price}->>'current'`)}, ${numericOrNull(sql`${price}->>'base'`)}, 0)`;
  const rawList = numericOrNull(sql`${price}->>'list'`);
  const list = sql`CASE WHEN ${rawList} > ${rawFinal} THEN ${rawList} END`;
  const ends = sql`${price}->>'discountEndsAt'`;
  const expired = sql`(CASE WHEN pg_input_is_valid(${ends}, 'timestamptz') THEN (${ends})::timestamptz <= now() ELSE false END)`;
  return {
    final: sql`CASE WHEN ${expired} AND ${list} IS NOT NULL THEN ${list} ELSE ${rawFinal} END`,
    list: sql`CASE WHEN ${expired} THEN NULL ELSE ${list} END`,
  };
}

/** Unlimited stock, or stock on the product (no variants) or on any variant. */
export function souqInStockSql(product: { id: SQL; trackStock: SQL; quantity: SQL }): SQL {
  return sql`(
    ${product.trackStock} = false
    OR (NOT EXISTS (SELECT 1 FROM product_variants stk_v WHERE stk_v.product_id = ${product.id}) AND ${product.quantity} > 0)
    OR EXISTS (SELECT 1 FROM product_variants stk_v WHERE stk_v.product_id = ${product.id} AND stk_v.stock > 0)
  )`;
}

/**
 * A card's add button can hand the product straight to the store's cart (F-118e):
 * no variants, or a variant the seller marked default that has stock (or stock
 * isn't tracked), and no customer requirements (F-91) to fill. Anything else
 * needs a choice, so the card opens the Souq product page instead.
 */
export function souqQuickAddSql(product: { id: SQL; trackStock: SQL; customerFields: SQL }): SQL {
  return sql`(
    (
      NOT EXISTS (SELECT 1 FROM product_variants qa_v WHERE qa_v.product_id = ${product.id})
      OR EXISTS (
        SELECT 1 FROM product_variants qa_v
        WHERE qa_v.product_id = ${product.id} AND qa_v.is_default = true
          AND (${product.trackStock} = false OR qa_v.stock > 0)
      )
    )
    AND CASE WHEN jsonb_typeof(${product.customerFields}) = 'array' THEN jsonb_array_length(${product.customerFields}) = 0 ELSE true END
  )`;
}

/**
 * Four CTEs: `souq_eligible` (stores passing §4.1–4.2), `souq_flagged` (their
 * active products the content filter flags, F-118j, worked out once per query),
 * `souq_stores` (eligible stores minus the adult-heavy ones) and `souq_ranked`
 * (listed products, §4.3–4.4, never a flagged one, one per catalog-split group:
 * the copy in the oldest eligible store). `exclusions` adds migration 0195's hidden products
 * (`souq_product_exclusions`, the seller's switch and Admin hides alike) and
 * hidden stores (`souq_store_exclusions`), each only once its table exists.
 */
export function souqListedProductsCte(opts: { exclusions: SouqExclusions }): SQL {
  const ready = souqExclusionTables(opts.exclusions);
  const excluded = ready.products
    ? sql`AND NOT EXISTS (SELECT 1 FROM souq_product_exclusions x WHERE x.product_id = p.id)`
    : sql``;
  const storeHidden = ready.stores
    ? sql`AND NOT EXISTS (SELECT 1 FROM souq_store_exclusions sx WHERE sx.store_id = stores.id)`
    : sql``;
  if (typeof opts.exclusions !== "boolean" && opts.exclusions.snapshot) return souqSnapshotCte({ excluded, storeHidden });
  return sql`souq_eligible AS (
    SELECT stores.id, stores.name, stores.subdomain, stores.created_at, stores.logo_url, stores.banner_url, stores.description,
      stores.default_locale
    FROM stores
    JOIN sellers se ON se.id = stores.seller_id
    WHERE stores.deleted_at IS NULL
      AND stores.status = 'active'
      AND stores.site_status = 'published'
      AND COALESCE(stores.settings->>'currency', 'EGP') = 'EGP'
      AND se.status = 'approved'
      AND ${souqActivatedSellerSql(sql.raw("stores.seller_id"))}
      ${storeHidden}
  ),
  souq_flagged AS (
    SELECT f.id, f.store_id, f.flag = 'adult' AS adult
    FROM (
      SELECT fp.id, fp.store_id, ${souqContentFlagSql({ id: sql.raw("fp.id"), categoryId: sql.raw("fp.category_id") })} AS flag
      FROM products fp
      JOIN souq_eligible fe ON fe.id = fp.store_id
      WHERE fp.status = 'active' AND fp.deleted_at IS NULL
    ) f
    WHERE f.flag IS NOT NULL
  ),
  souq_stores AS (
    SELECT e.* FROM souq_eligible e
    WHERE NOT EXISTS (
      SELECT 1 FROM (SELECT count(*) AS adult FROM souq_flagged ff WHERE ff.store_id = e.id AND ff.adult) fa
      WHERE ${souqAdultHeavySql(
        sql.raw("fa.adult"),
        sql.raw("(SELECT count(*) FROM products fa_p WHERE fa_p.store_id = e.id AND fa_p.status = 'active' AND fa_p.deleted_at IS NULL)"),
      )}
    )
  ),
  souq_ranked AS (
    SELECT DISTINCT ON (COALESCE(split.old_id, p.id))
      p.id, p.store_id, p.category_id, p.created_at, p.average_rating, p.review_count,
      p.images, p.price, p.track_stock, p.quantity, p.customer_fields,
      ss.name AS store_name, ss.subdomain AS store_subdomain
    FROM products p
    JOIN souq_stores ss ON ss.id = p.store_id
    LEFT JOIN product_store_split split ON split.entity = 'product' AND split.new_id = p.id
    WHERE p.status = 'active'
      AND p.deleted_at IS NULL
      AND NOT p.hide_from_listings
      AND jsonb_typeof(p.images) = 'array'
      AND jsonb_array_length(p.images) > 0
      AND p.category_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM souq_flagged fx WHERE fx.id = p.id)
      ${excluded}
    ORDER BY COALESCE(split.old_id, p.id), ss.created_at ASC, p.id ASC
  )`;
}

/**
 * `souq_stores` and `souq_ranked` from the saved ids (0218), with the same
 * columns as the full query. Only what is slow to work out is trusted from the
 * snapshot: the seller's activation, the content filter and the dedupe.
 * Everything cheap is checked again on the live rows, so an unpublished store
 * or a trashed, hidden or excluded product leaves Souq at once.
 */
function souqSnapshotCte(live: { excluded: SQL; storeHidden: SQL }): SQL {
  return sql`souq_stores AS (
    SELECT stores.id, stores.name, stores.subdomain, stores.created_at, stores.logo_url, stores.banner_url, stores.description,
      stores.default_locale
    FROM souq_listed_stores ls
    JOIN stores ON stores.id = ls.store_id
    JOIN sellers se ON se.id = stores.seller_id
    WHERE stores.deleted_at IS NULL
      AND stores.status = 'active'
      AND stores.site_status = 'published'
      AND COALESCE(stores.settings->>'currency', 'EGP') = 'EGP'
      AND se.status = 'approved'
      ${live.storeHidden}
  ),
  souq_ranked AS (
    SELECT p.id, p.store_id, p.category_id, p.created_at, p.average_rating, p.review_count,
      p.images, p.price, p.track_stock, p.quantity, p.customer_fields,
      ss.name AS store_name, ss.subdomain AS store_subdomain
    FROM souq_listed_products lp
    JOIN products p ON p.id = lp.product_id AND p.store_id = lp.store_id
    JOIN souq_stores ss ON ss.id = lp.store_id
    WHERE p.status = 'active'
      AND p.deleted_at IS NULL
      AND NOT p.hide_from_listings
      AND jsonb_typeof(p.images) = 'array'
      AND jsonb_array_length(p.images) > 0
      AND p.category_id IS NOT NULL
      ${live.excluded}
  )`;
}

/**
 * Makes 0218's tables match the full query, in one statement, so a reader sees
 * the old list or the new one. Only rows that differ are written. `changed`
 * is how many did.
 */
export function souqRefreshListingSql(tables: { products: boolean; stores: boolean }): SQL {
  return sql`WITH ${souqListedProductsCte({ exclusions: { products: tables.products, stores: tables.stores } })},
    gone_products AS (
      DELETE FROM souq_listed_products l WHERE NOT EXISTS (SELECT 1 FROM souq_ranked r WHERE r.id = l.product_id) RETURNING 1
    ),
    gone_stores AS (
      DELETE FROM souq_listed_stores l WHERE NOT EXISTS (SELECT 1 FROM souq_stores ss WHERE ss.id = l.store_id) RETURNING 1
    ),
    new_products AS (
      INSERT INTO souq_listed_products (product_id, store_id) SELECT r.id, r.store_id FROM souq_ranked r
      ON CONFLICT (product_id) DO UPDATE SET store_id = EXCLUDED.store_id
        WHERE souq_listed_products.store_id <> EXCLUDED.store_id
      RETURNING 1
    ),
    new_stores AS (
      INSERT INTO souq_listed_stores (store_id) SELECT ss.id FROM souq_stores ss
      ON CONFLICT (store_id) DO NOTHING
      RETURNING 1
    ),
    stamp AS (
      INSERT INTO souq_listing_refresh (id, refreshed_at) VALUES (1, now())
      ON CONFLICT (id) DO UPDATE SET refreshed_at = EXCLUDED.refreshed_at
    )
    SELECT (SELECT count(*) FROM gone_products) + (SELECT count(*) FROM gone_stores)
      + (SELECT count(*) FROM new_products) + (SELECT count(*) FROM new_stores) AS changed`;
}

const inList = (values: readonly (string | number)[]) =>
  sql`(${sql.join(
    values.map((v) => sql`${v}`),
    sql`, `,
  )})`;

/**
 * `souq_cards`: the listed products in scope (category, store, deals) matching
 * every search term, with titles, slugs, price and stock. Scope applies after
 * dedupe, so a copy hidden by an older store's copy stays hidden.
 */
function souqCardsCte(input: { query: SouqQuery; scope: SouqScope; exclusions: SouqExclusions }): SQL {
  const { scope } = input;
  const price = souqPriceSql(sql.raw("r.price"));
  const where: SQL[] = [sql`TRUE`];
  if (scope.categoryIds) {
    where.push(scope.categoryIds.length > 0 ? sql`r.category_id IN ${inList(scope.categoryIds)}` : sql`FALSE`);
  }
  if (scope.storeId) where.push(sql`r.store_id = ${scope.storeId}`);
  const haystack = souqNormalizedSql(sql`COALESCE(ar.title, '') || ' ' || COALESCE(en.title, '') || ' ' || r.store_name`);
  for (const term of souqSearchTerms(input.query.q)) {
    where.push(sql`${haystack} LIKE ${`%${escapeLikePattern(term)}%`} ESCAPE '\\'`);
  }
  const cards = sql`souq_cards_all AS (
    SELECT r.id, r.store_id, r.category_id, r.created_at, r.average_rating, r.review_count,
      r.store_name, r.store_subdomain,
      CASE jsonb_typeof(r.images->0) WHEN 'string' THEN r.images->>0 WHEN 'object' THEN r.images->0->>'url' END AS image_key,
      ar.title AS title_ar, en.title AS title_en, ar.slug AS slug_ar, en.slug AS slug_en,
      ${price.final} AS final_price,
      ${price.list} AS list_price,
      ${souqInStockSql({ id: sql.raw("r.id"), trackStock: sql.raw("r.track_stock"), quantity: sql.raw("r.quantity") })} AS in_stock,
      ${souqQuickAddSql({ id: sql.raw("r.id"), trackStock: sql.raw("r.track_stock"), customerFields: sql.raw("r.customer_fields") })} AS quick_add
    FROM souq_ranked r
    LEFT JOIN LATERAL (
      SELECT t.title, t.slug FROM product_translations t
      WHERE t.product_id = r.id AND t.locale = 'ar'
      ORDER BY t.created_at DESC NULLS LAST, t.id
      LIMIT 1
    ) ar ON TRUE
    LEFT JOIN LATERAL (
      SELECT t.title, t.slug FROM product_translations t
      WHERE t.product_id = r.id AND t.locale = 'en'
      ORDER BY t.created_at DESC NULLS LAST, t.id
      LIMIT 1
    ) en ON TRUE
    WHERE ${sql.join(where, sql` AND `)}
  ),
  souq_cards AS (
    SELECT * FROM souq_cards_all ${scope.dealsOnly ? sql`WHERE list_price IS NOT NULL` : sql``}
  )`;
  return sql`${souqListedProductsCte({ exclusions: input.exclusions })}, ${cards}`;
}

/** The shopper's filters (not scope): store, price, rating, sale, stock. */
function souqFilterWhere(query: SouqQuery): SQL {
  const where: SQL[] = [sql`TRUE`];
  if (query.stores.length > 0) where.push(sql`c.store_subdomain IN ${inList(query.stores)}`);
  if (query.priceMin != null) where.push(sql`c.final_price >= ${query.priceMin}`);
  if (query.priceMax != null) where.push(sql`c.final_price <= ${query.priceMax}`);
  if (query.minRating != null) where.push(sql`c.average_rating >= ${query.minRating}`);
  if (query.onSale) where.push(sql`c.list_price IS NOT NULL`);
  if (query.inStock) where.push(sql`c.in_stock`);
  return sql.join(where, sql` AND `);
}

function sortSql(sort: SouqSort): SQL {
  switch (sort) {
    case "newest":
      return sql`c.created_at DESC NULLS LAST`;
    case "price_asc":
      return sql`c.final_price ASC`;
    case "price_desc":
      return sql`c.final_price DESC`;
    case "best_selling":
      return sql`COALESCE(sl.sales, 0) DESC, c.created_at DESC NULLS LAST`;
    case "top_rated":
      return sql`c.average_rating DESC NULLS LAST, COALESCE(c.review_count, 0) DESC`;
    case "relevance":
    default:
      return sql`COALESCE(sl.sales, 0) DESC, c.average_rating DESC NULLS LAST, c.created_at DESC NULLS LAST`;
  }
}

/** Orders in the last 30 days per listed product: real (not test), not cancelled, paid or COD. */
const SALES_CTE = sql`souq_sales AS (
  SELECT oi.product_id, count(DISTINCT oi.order_id) AS sales
  FROM order_items oi
  JOIN orders o ON o.id = oi.order_id
  WHERE oi.product_id IN (SELECT id FROM souq_cards)
    AND o.created_at > now() - interval '30 days'
    AND o.is_test = false
    AND o.status NOT IN ('cancelled', 'payment_processing')
  GROUP BY oi.product_id
)`;

export type SouqListingSqlInput = {
  query: SouqQuery;
  scope: SouqScope;
  locale: "ar" | "en";
  exclusions: SouqExclusions;
  limit: number;
  offset: number;
};

/**
 * One page of cards, in-stock first, with the filtered total on every row and
 * each card's 30-day order count (`order_count_30d`, shown rounded down on the
 * card from 10 up, design proposal §6, owner O4). Sales only order the rows for
 * the sorts that use them.
 */
export function souqListingSql(input: SouqListingSqlInput): SQL {
  return sql`WITH ${souqCardsCte(input)}, ${SALES_CTE}
    SELECT c.id, c.store_id, c.store_name, c.store_subdomain, c.image_key,
      c.title_ar, c.title_en, c.slug_ar, c.slug_en,
      c.final_price, c.list_price, c.average_rating, c.review_count, c.in_stock, c.quick_add, c.created_at,
      COALESCE(sl.sales, 0) AS order_count_30d,
      count(*) OVER () AS total
    FROM souq_cards c
    LEFT JOIN souq_sales sl ON sl.product_id = c.id
    WHERE ${souqFilterWhere(input.query)}
    ORDER BY c.in_stock DESC, ${sortSql(input.query.sort)}, c.id ASC
    LIMIT ${input.limit} OFFSET ${input.offset}`;
}

/** The filtered total alone, for a page past the end (no rows to carry it). */
export function souqCountSql(input: { query: SouqQuery; scope: SouqScope; exclusions: SouqExclusions }): SQL {
  return sql`WITH ${souqCardsCte(input)}
    SELECT count(*) AS total FROM souq_cards c WHERE ${souqFilterWhere(input.query)}`;
}

/**
 * Filter counts over scope + search only, ignoring the store, price, rating,
 * sale and stock filters, so a shopper can always widen a filter. One row.
 */
export function souqFacetsSql(input: { query: SouqQuery; scope: SouqScope; exclusions: SouqExclusions }): SQL {
  return sql`WITH ${souqCardsCte(input)}
    SELECT
      (SELECT COALESCE(json_agg(json_build_object('id', x.category_id, 'count', x.n) ORDER BY x.n DESC), '[]'::json)
         FROM (SELECT category_id, count(*) AS n FROM souq_cards GROUP BY category_id) x) AS categories,
      (SELECT COALESCE(json_agg(json_build_object('subdomain', x.store_subdomain, 'name', x.store_name, 'count', x.n) ORDER BY x.n DESC, x.store_name), '[]'::json)
         FROM (SELECT store_subdomain, store_name, count(*) AS n FROM souq_cards GROUP BY store_subdomain, store_name) x) AS stores,
      min(c.final_price) AS price_min,
      max(c.final_price) AS price_max,
      count(*) FILTER (WHERE c.list_price IS NOT NULL) AS on_sale,
      count(*) FILTER (WHERE c.in_stock) AS in_stock,
      count(*) FILTER (WHERE c.average_rating >= 4) AS rating4,
      count(*) FILTER (WHERE c.average_rating >= 3) AS rating3
    FROM souq_cards c`;
}

/**
 * A stored photo value that can be a photo, in SQL: an `http(s)://` or `//` URL
 * with a dotted host and a path, or a Storage path (no scheme) ending in a file
 * extension. Mirrors `souqImageSrc` (apps/ecommerce/lib/souq/souq-image.lib.ts)
 * closely enough to skip the split-import fragments (`https://artisanalscent`,
 * `jpg`); the app still checks the value and shows a placeholder if it fails.
 */
function souqUsablePhotoSql(key: SQL): SQL {
  return sql`(${key} ~* '^(https?:)?//[^/]+\\.[^/]+/.' OR (${key} !~* '^[a-z][a-z0-9+.-]*:' AND ${key} ~* '\\.[a-z0-9]{2,5}$'))`;
}

/**
 * One store's first-added listed product with a usable photo per platform
 * category (direct, one query for all of the store's categories): oldest
 * `created_at`, then id. Scoped after the dedupe, like every Souq scope, and
 * the store id is a bound parameter. Public fields only (F-118d, 2026-12-02).
 */
export function souqStoreCategoryPhotosSql(opts: { exclusions: SouqExclusions; storeId: string }): SQL {
  return sql`WITH ${souqListedProductsCte(opts)}
  SELECT DISTINCT ON (x.category_id) x.category_id, x.image_key AS first_image_key,
    floor(extract(epoch FROM x.created_at) * 1000) AS first_created_ms, x.id AS first_product_id
  FROM (
    SELECT r.category_id, r.created_at, r.id,
      btrim(CASE jsonb_typeof(r.images->0) WHEN 'string' THEN r.images->>0 WHEN 'object' THEN r.images->0->>'url' END) AS image_key
    FROM souq_ranked r
    WHERE r.store_id = ${opts.storeId}
  ) x
  WHERE ${souqUsablePhotoSql(sql.raw("x.image_key"))}
  ORDER BY x.category_id, x.created_at ASC NULLS LAST, x.id ASC`;
}

/**
 * Per platform category, in one query for the whole tree: its listed products
 * (`n`, the tree's direct counts) and the first-added one with a usable photo
 * (oldest `created_at`, then id) in the listed, deduped set, so a category with
 * no `image_url` shows a product shoppers can open (owner, 2026-12-02, F-118d).
 * `buildSouqCategoryTree` picks the oldest of a whole subtree from these rows.
 */
export function souqCategoryStatsSql(opts: { exclusions: SouqExclusions }): SQL {
  return sql`WITH ${souqListedProductsCte(opts)},
  souq_category_photos AS (
    SELECT DISTINCT ON (x.category_id) x.category_id, x.image_key, x.created_at, x.id
    FROM (
      SELECT r.category_id, r.created_at, r.id,
        btrim(CASE jsonb_typeof(r.images->0) WHEN 'string' THEN r.images->>0 WHEN 'object' THEN r.images->0->>'url' END) AS image_key
      FROM souq_ranked r
    ) x
    WHERE ${souqUsablePhotoSql(sql.raw("x.image_key"))}
    ORDER BY x.category_id, x.created_at ASC NULLS LAST, x.id ASC
  )
  SELECT c.category_id, c.n, f.image_key AS first_image_key, floor(extract(epoch FROM f.created_at) * 1000) AS first_created_ms, f.id AS first_product_id
  FROM (SELECT category_id, count(*) AS n FROM souq_ranked GROUP BY category_id) c
  LEFT JOIN souq_category_photos f ON f.category_id = c.category_id`;
}

/**
 * Eligible stores with their listed product count and the public host of their
 * active custom domain (the rule of `customDomainPublicHostSql`, in the same
 * query so there is no query per store). With `subdomain`, that store alone.
 */
export function souqStoresSql(opts: { exclusions: SouqExclusions; subdomain?: string }): SQL {
  return sql`WITH ${souqListedProductsCte(opts)}
    SELECT ss.id, ss.name, ss.subdomain, ss.logo_url, ss.banner_url, ss.description, ss.default_locale, ss.created_at,
      dom.host AS custom_domain,
      (SELECT count(*) FROM souq_ranked r WHERE r.store_id = ss.id) AS product_count
    FROM souq_stores ss
    LEFT JOIN LATERAL (
      SELECT ${customDomainPublicHostRawSql("d")} AS host
      FROM seller_custom_domains d
      WHERE d.store_id = ss.id AND d.status = 'active'
      ORDER BY d.created_at ASC
      LIMIT 1
    ) dom ON TRUE
    ${opts.subdomain != null ? sql`WHERE ss.subdomain = ${opts.subdomain}` : sql``}
    ORDER BY product_count DESC, ss.name ASC`;
}

/** Product photos per store on the stores index (`/stores`). */
export const SOUQ_STORE_THUMBS = 3;

/**
 * For every eligible store with a listed product, in one query for all stores
 * (the stores index, F-118d): its newest listed products with a usable photo
 * (`thumbs`, at most SOUQ_STORE_THUMBS, newest first) and the platform
 * categories of its listed products (`category_ids`, for the department
 * filter). Over the same listed, deduped set as every other Souq read.
 */
export function souqStoreShowcaseSql(opts: { exclusions: SouqExclusions }): SQL {
  return sql`WITH ${souqListedProductsCte(opts)},
  souq_store_photos AS (
    SELECT x.store_id, x.id, x.image_key,
      row_number() OVER (PARTITION BY x.store_id ORDER BY x.created_at DESC NULLS LAST, x.id ASC) AS n
    FROM (
      SELECT r.store_id, r.id, r.created_at,
        btrim(CASE jsonb_typeof(r.images->0) WHEN 'string' THEN r.images->>0 WHEN 'object' THEN r.images->0->>'url' END) AS image_key
      FROM souq_ranked r
    ) x
    WHERE ${souqUsablePhotoSql(sql.raw("x.image_key"))}
  )
  SELECT c.store_id, c.category_ids, COALESCE(t.thumbs, '[]'::json) AS thumbs
  FROM (
    SELECT store_id, json_agg(DISTINCT category_id::text) AS category_ids
    FROM souq_ranked
    GROUP BY store_id
  ) c
  LEFT JOIN (
    SELECT store_id, json_agg(json_build_object('id', id, 'key', image_key) ORDER BY n) AS thumbs
    FROM souq_store_photos
    WHERE n <= ${sql.raw(String(SOUQ_STORE_THUMBS))}
    GROUP BY store_id
  ) t ON t.store_id = c.store_id`;
}

/**
 * The listed product behind a Souq product page (`/p/<subdomain>/<slug>`): in
 * the eligible, deduped set of that store, matched by the slug Souq links use
 * (the latest translation per locale, as in `souqCardsCte`), the page locale's
 * first, else the other locale's. One row at most; `seller_id` stays on the
 * server (the page needs it for the store's own product read).
 */
export function souqProductRefSql(opts: {
  exclusions: SouqExclusions;
  subdomain: string;
  slug: string;
  locale: "ar" | "en";
}): SQL {
  const other = opts.locale === "ar" ? "en" : "ar";
  const slugOf = (locale: string) => sql`(
      SELECT t.slug FROM product_translations t
      WHERE t.product_id = r.id AND t.locale = ${locale}
      ORDER BY t.created_at DESC NULLS LAST, t.id
      LIMIT 1
    )`;
  return sql`WITH ${souqListedProductsCte({ exclusions: opts.exclusions })}
    SELECT r.id, r.store_id, r.category_id, st.seller_id
    FROM souq_ranked r
    JOIN stores st ON st.id = r.store_id
    LEFT JOIN LATERAL (SELECT ${slugOf(opts.locale)} AS slug) own ON TRUE
    LEFT JOIN LATERAL (SELECT ${slugOf(other)} AS slug) alt ON TRUE
    WHERE r.store_subdomain = ${opts.subdomain}
      AND (own.slug = ${opts.slug} OR alt.slug = ${opts.slug})
    ORDER BY (own.slug = ${opts.slug}) IS TRUE DESC, r.created_at ASC, r.id ASC
    LIMIT 1`;
}
