import { db, sql } from "@workspace/db";
import { getPriceFinal, getPriceList } from "@workspace/lib";
import { availableUnits } from "@workspace/lib/orders/min-order-quantity";
import { applyBundleAvailability, firstImage } from "@workspace/lib/products/bundles/server";
import { aliasedProductShownInStore } from "@workspace/lib/stores/scope/server";
import { isSwitchOn } from "@workspace/lib/stores/switches/server";
import type { ProductFact, ProductQuery, SearchGroup } from "../store-connector.types";
import { exactPatterns, francoPattern, typoPatterns, wordPatterns } from "./search-patterns.lib";

/**
 * A store's products as its storefront shows them: active, not hidden from
 * lists, this store's (`productShownInStore`). Always read live (CLAUDE.md
 * rule 8). One query finds and reads them, whatever the number of products.
 */

export type StoreScope = { sellerId: string; storeId: string; locale: "ar" | "en"; currency: string; hiddenProductIds?: readonly string[]; hiddenCategoryIds?: readonly string[] };

/** What the seller keeps out of the chat: products, and categories with everything inside them. */
function notHidden({ sellerId, hiddenProductIds = [], hiddenCategoryIds = [] }: StoreScope): SQL {
  const hiddenIn = sql`WITH RECURSIVE hidden AS (
    SELECT c.id FROM seller_product_categories c WHERE c.seller_id = ${sellerId} AND c.id = ANY(${textArray(hiddenCategoryIds)}::uuid[])
    UNION SELECT c.id FROM seller_product_categories c JOIN hidden ON c.parent_id = hidden.id
  ) SELECT id FROM hidden`;
  return sql`${hiddenProductIds.length ? sql`AND NOT p.id = ANY(${textArray(hiddenProductIds)}::uuid[])` : sql``}
        ${hiddenCategoryIds.length ? sql`AND (p.seller_category_id IS NULL OR p.seller_category_id NOT IN (${hiddenIn}))` : sql``}`;
}

type Row = {
  id: string;
  titles: Record<string, string | null> | null;
  descriptions: Record<string, string | null> | null;
  price: unknown;
  quantity: string;
  trackStock: boolean;
  isBundle: boolean;
  preorderEnabled: boolean;
  minOrderQuantity: number;
  images: unknown;
  slugs: Record<string, string | null> | null;
  options: { title: string | null; option1: string | null; option2: string | null; option3: string | null; price: unknown; stock: number | null }[] | null;
  score: number;
};

type SQL = ReturnType<typeof sql>;

const textArray = (values: readonly string[]) => sql`ARRAY[${sql.join(values.map((value) => sql`${value}`), sql`, `)}]::text[]`;

/** `normalizeDocsSearch` in SQL, words parted by one space, a space at each end. */
const searchTextSql = (value: SQL) =>
  sql`(' ' || regexp_replace(translate(lower(coalesce(${value}, '')), 'أإآٱةى٠١٢٣٤٥٦٧٨٩ًٌٍَُِّْـ', 'ااااهي0123456789'), '[^[:alnum:]ء-ي]+', ' ', 'g') || ' ')`;

/** Consonants only, for Franco: "جزمه سودا" is "جزم سد". */
const skeletonSql = (text: SQL) => sql`translate(${text}, 'اويهئؤءطصضظذ', '      ')`;

function scoreSql(group: SearchGroup, loose: boolean): SQL {
  const exact = exactPatterns(group);
  const typos = loose ? typoPatterns(group) : [];
  const franco = loose ? francoPattern(group) : null;
  return sql`CASE
    ${exact.length ? sql`WHEN s.title LIKE ANY(${textArray(exact)}) THEN 10 WHEN s.category LIKE ANY(${textArray(exact)}) THEN 6 WHEN s.options LIKE ANY(${textArray(exact)}) THEN 6` : sql``}
    ${typos.length ? sql`WHEN s.title LIKE ANY(${textArray(typos)}) THEN 5` : sql``}
    ${franco ? sql`WHEN s.bones LIKE ${franco} THEN 4` : sql``}
    ${exact.length ? sql`WHEN s.description LIKE ANY(${textArray(exact)}) THEN 2` : sql``}
    WHEN false THEN 0 ELSE 0 END`;
}

/** Its category, or its name as the shopper sees it, says one of these. */
const isCalled = (patterns: string[], locale: string) => sql`(
          ${searchTextSql(sql`(SELECT concat_ws(' ', c.name, c.name_ar) FROM seller_product_categories c WHERE c.id = p.seller_category_id AND c.seller_id = p.seller_id)`)} LIKE ANY(${textArray(patterns)})
          OR ${searchTextSql(sql`(SELECT pt.title FROM product_translations pt WHERE pt.product_id = p.id AND pt.locale IN ('ar', 'en') ORDER BY pt.locale = ${locale} DESC LIMIT 1)`)} LIKE ANY(${textArray(patterns)})
        )`;

async function readRows(scope: StoreScope, input: { ids?: readonly string[]; query?: ProductQuery; loose?: boolean; catalogSplit: boolean }): Promise<Row[]> {
  const { ids, query, loose = false, catalogSplit } = input;
  const groups = query?.groups ?? [];
  const without = (query?.exclude ?? []).flatMap(wordPatterns);
  const final = sql`(p.price->>'final')::numeric`;
  const byPrice = query?.sort === "cheapest" ? sql`final_price ASC NULLS LAST,` : query?.sort === "dearest" ? sql`final_price DESC NULLS LAST,` : sql``;
  const order = ids ? sql`array_position(${textArray(ids)}::uuid[], id)` : sql`score DESC, ${byPrice} is_featured DESC NULLS LAST, created_at DESC, id`;
  const rows = await db.execute(sql`
    WITH shown AS MATERIALIZED (
      SELECT p.id, ${groups.length ? sql.join(groups.map((group) => scoreSql(group, loose)), sql` + `) : sql`1`} AS score, ${final} AS final_price, p.is_featured, p.created_at
      FROM products p
      ${
        groups.length
          ? sql`CROSS JOIN LATERAL (
        SELECT t.title, ${loose ? skeletonSql(sql`t.title`) : sql`''`} AS bones, t.description,
          ${searchTextSql(sql`(SELECT concat_ws(' ', c.name, c.name_ar) FROM seller_product_categories c WHERE c.id = p.seller_category_id AND c.seller_id = p.seller_id)`)} AS category,
          ${searchTextSql(sql`(SELECT string_agg(DISTINCT concat_ws(' ', v.option1, v.option2, v.option3), ' ') FROM product_variants v WHERE v.product_id = p.id)`)} AS options
        FROM (
          SELECT ${searchTextSql(sql`string_agg(pt.title, ' ')`)} AS title, ${searchTextSql(sql`string_agg(left(pt.description, 600), ' ')`)} AS description
          FROM product_translations pt WHERE pt.product_id = p.id AND pt.locale IN ('ar', 'en')
        ) t
      ) s`
          : sql``
      }
      WHERE p.seller_id = ${scope.sellerId}
        AND p.status = 'active' AND p.deleted_at IS NULL AND p.purged_at IS NULL
        AND ${ids ? sql`p.id = ANY(${textArray(ids)}::uuid[])` : sql`p.hide_from_listings = false`}
        AND ${aliasedProductShownInStore("p", { storeId: scope.storeId, catalogSplit })}
        ${notHidden(scope)}
        ${without.length ? sql`AND NOT ${isCalled(without, scope.locale)}` : sql``}
        ${query?.maxPrice !== undefined ? sql`AND ${final} <= ${query.maxPrice}` : sql``}
    ), top AS (
      SELECT *, row_number() OVER (ORDER BY ${order}) AS place FROM (SELECT *, max(score) OVER () AS best FROM shown) scored
      WHERE score > 0 AND score * 2 >= best
      ORDER BY place
      LIMIT ${ids ? ids.length : (query?.limit ?? 0)}
    )
    SELECT p.id, p.price, p.images, p.quantity::text AS "quantity", p.track_stock AS "trackStock", p.is_bundle AS "isBundle",
      p.preorder_enabled AS "preorderEnabled", p.min_order_quantity AS "minOrderQuantity", top.score::int AS score,
      (SELECT jsonb_object_agg(pt.locale, pt.title) FROM product_translations pt WHERE pt.product_id = p.id AND pt.locale IN ('ar', 'en')) AS titles,
      (SELECT jsonb_object_agg(pt.locale, pt.slug) FROM product_translations pt WHERE pt.product_id = p.id AND pt.locale IN ('ar', 'en')) AS slugs,
      (SELECT jsonb_object_agg(pt.locale, left(pt.description, 900)) FROM product_translations pt WHERE pt.product_id = p.id AND pt.locale IN ('ar', 'en')) AS descriptions,
      (SELECT jsonb_agg(jsonb_build_object('title', v.title, 'option1', v.option1, 'option2', v.option2, 'option3', v.option3, 'price', v.price, 'stock', v.stock) ORDER BY v.position, v.id)
        FROM product_variants v WHERE v.product_id = p.id) AS options
    FROM top JOIN products p ON p.id = top.id
    ORDER BY top.place
  `);
  return rows as unknown as Row[];
}

const inLocale = (texts: Record<string, string | null> | null, locale: string) =>
  texts?.[locale]?.trim() || Object.values(texts ?? {}).find((text) => text?.trim())?.trim() || "";

const plainText = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

function toFact(row: Row, scope: StoreScope): ProductFact {
  const options = row.options ?? [];
  const price = getPriceFinal(row.price);
  const list = getPriceList(row.price);
  const units = availableUnits({ trackStock: row.trackStock, productQuantity: row.quantity, variantStocks: options.map((option) => option.stock) });
  return {
    id: row.id,
    title: inLocale(row.titles, scope.locale),
    price,
    listPrice: list !== null && list > price ? list : null,
    currency: scope.currency,
    available: units > 0 && units >= Math.max(1, row.minOrderQuantity),
    preorder: row.preorderEnabled,
    options: options.map((option) => ({
      name: [option.option1, option.option2, option.option3].filter(Boolean).join(" / ") || option.title || "",
      available: row.trackStock === false || Number(option.stock ?? 0) > 0,
      // The cart's rule: the option's own price, else the product's.
      price: getPriceFinal(option.price) || price,
    })).filter((option) => option.name),
    image: firstImage(row.images),
    path: `/products/${inLocale(row.slugs, scope.locale) || row.id}`,
    summary: plainText(inLocale(row.descriptions, scope.locale)),
  };
}

const toFacts = async (rows: Row[], scope: StoreScope) => (await applyBundleAvailability(scope.storeId, rows)).map((row) => toFact(row, scope));

export async function findStoreProducts(scope: StoreScope, query: ProductQuery): Promise<ProductFact[]> {
  const catalogSplit = await isSwitchOn("stores_catalog_split");
  const exact = await readRows(scope, { query, catalogSplit });
  // The slower search that forgives typos runs only when no product has every word in its name, category or options.
  const good = (rows: Row[]) => rows.some((row) => row.score >= query.groups.length * 6);
  let needsLoose = query.groups.length > 0 && !good(exact);
  if (needsLoose && query.maxPrice !== undefined && good(await readRows(scope, { query: { ...query, maxPrice: undefined, limit: 1 }, catalogSplit }))) {
    // The store has it, only dearer: a "typo" would offer something else ("قلايه" is one letter from "غلايه").
    needsLoose = false;
  }
  const rows = needsLoose ? await readRows(scope, { query, catalogSplit, loose: true }) : exact;
  return toFacts(rows, scope);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function readStoreProducts(scope: StoreScope, ids: readonly string[]): Promise<ProductFact[]> {
  const wanted = [...new Set(ids)].filter((id) => UUID.test(id));
  if (!wanted.length) return [];
  return toFacts(await readRows(scope, { ids: wanted, catalogSplit: await isSwitchOn("stores_catalog_split") }), scope);
}
