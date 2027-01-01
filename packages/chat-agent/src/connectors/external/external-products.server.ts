import { and, chatProducts, db, eq, sql } from "@workspace/db";
import { readProduct, type FoundProduct, type ReadDeps } from "@workspace/store-reader";
import type { ChatScope } from "../../sites/chat-scope";
import { wordPatterns } from "../search-patterns.lib";
import { scoreSql, searchTextSql, searchTwice, skeletonSql, textArray, type SQL } from "../search-score.server";
import type { ProductFact, ProductQuery } from "../store-connector.types";

/**
 * An outside store's products. The saved copy finds them; each one shown is read
 * again on its own page, so a price or stock is at most a minute old. What can't
 * be confirmed in time has no price. Products from the seller's own file have no
 * page we can trust for that: their cards say the file's day.
 */

/** Pages opened for one question. */
const MAX_CHECKED = 5;
/** And when an old chat is opened again: its last products. */
const MAX_REOPENED = 8;
const WAIT_MS = 2_000;
const FRESH_SECONDS = 60;

export type PageDeps = { get: ReadDeps["get"]; waitMs?: number };

type Row = {
  id: string;
  url: string;
  title: string;
  price: string | null;
  priceFrom: boolean;
  listPrice: string | null;
  currency: string | null;
  available: boolean | null;
  options: { name: string; values: string[] }[];
  image: string | null;
  summary: string;
  fresh: boolean;
  /** The day of the seller's file it came from. */
  pricedOn: string | null;
  score: number;
};

async function readRows({ accountId, siteId }: ChatScope, input: { ids: readonly string[] } | { query: ProductQuery; loose: boolean }): Promise<Row[]> {
  const ids = "ids" in input ? input.ids : null;
  const { query, loose } = "query" in input ? input : { query: null, loose: false };
  const groups = query?.groups ?? [];
  const without = (query?.exclude ?? []).flatMap(wordPatterns);
  const title = searchTextSql(sql`c.title`);
  const byPrice = query?.sort === "cheapest" ? sql`price ASC NULLS LAST,` : query?.sort === "dearest" ? sql`price DESC NULLS LAST,` : sql``;
  const order: SQL = ids ? sql`array_position(${textArray(ids)}::uuid[], id)` : sql`score DESC, ${byPrice} (available IS NOT FALSE) DESC, id`;
  const rows = await db.execute(sql`
    WITH shown AS MATERIALIZED (
      SELECT c.*, r.from_file, ${groups.length ? sql.join(groups.map((group) => scoreSql(group, loose)), sql` + `) : sql`1`} AS score
      FROM public.chat_products c
      JOIN public.chat_site_reads r ON r.site_id = c.site_id AND r.account_id = c.account_id AND r.live_run = c.run
      ${
        groups.length
          ? sql`CROSS JOIN LATERAL (SELECT t.title, '' AS category, t.description, ${loose ? skeletonSql(sql`t.title`) : sql`''`} AS bones,
          ${searchTextSql(sql`(SELECT string_agg(v.value, ' ') FROM jsonb_array_elements(c.options) o, jsonb_array_elements_text(o.value->'values') v)`)} AS options
        FROM (SELECT ${title} AS title, ${searchTextSql(sql`left(c.summary, 600)`)} AS description) t
      ) s`
          : sql``
      }
      WHERE c.site_id = ${siteId} AND c.account_id = ${accountId} AND NOT c.hidden AND c.url LIKE 'https://%'
        ${ids ? sql`AND c.id = ANY(${textArray(ids)}::uuid[])` : sql``}
        ${without.length ? sql`AND NOT ${title} LIKE ANY(${textArray(without)})` : sql``}
        ${query?.maxPrice !== undefined ? sql`AND c.price <= ${query.maxPrice}` : sql``}
    )
    SELECT id, url, title, price, price_from AS "priceFrom", list_price AS "listPrice", currency, available, options, image, summary,
      seen_at > now() - make_interval(secs => ${FRESH_SECONDS}) AS fresh,
      CASE WHEN from_file THEN to_char(seen_at AT TIME ZONE 'Africa/Cairo', 'YYYY-MM-DD') END AS "pricedOn", score::int AS score
    FROM (SELECT *, max(score) OVER () AS best FROM shown) scored
    WHERE score > 0 AND score * 2 >= best
    ORDER BY ${order}
    LIMIT ${ids ? ids.length : query!.limit}
  `);
  return rows as unknown as Row[];
}

const toCheck = ({ fresh, pricedOn }: Row) => !fresh && !pricedOn;

type Shown = Pick<FoundProduct, "price" | "priceFrom" | "listPrice" | "currency" | "available">;

const UNCONFIRMED: Shown = { price: null, priceFrom: false, listPrice: null, currency: null, available: null };
const number = (value: string | null) => (value === null ? null : Number(value));

/** The page now, saved for the next question. A removed product leaves the chat until a reading finds it again. */
async function lookAgain({ accountId, siteId }: ChatScope, row: Row, get: PageDeps["get"]): Promise<Shown | "gone"> {
  const mine = and(eq(chatProducts.id, row.id), eq(chatProducts.siteId, siteId), eq(chatProducts.accountId, accountId));
  const found = await readProduct(get, row.url);
  if (!found) return UNCONFIRMED;
  if (found === "gone") {
    await db.delete(chatProducts).where(mine);
    return "gone";
  }
  const { price, priceFrom, listPrice, currency, available } = found;
  await db.update(chatProducts).set({ price: price?.toFixed(3) ?? null, priceFrom, listPrice: listPrice?.toFixed(3) ?? null, currency, available, seenAt: sql`now()` }).where(mine);
  return { price, priceFrom, listPrice, currency, available };
}

const https = (address: string | null) => (address?.startsWith("https://") ? address : null);

function toFact(row: Row, shown: Shown): ProductFact {
  // An amount without its currency says nothing.
  const price = shown.currency ? shown.price : null;
  return {
    id: row.id,
    title: row.title,
    price,
    priceFrom: price !== null && shown.priceFrom,
    listPrice: price === null ? null : shown.listPrice,
    currency: shown.currency ?? "",
    ...(price !== null && row.pricedOn && { pricedOn: row.pricedOn }),
    available: shown.available,
    preorder: false,
    options: row.options.flatMap(({ name, values }) => values.map((value) => ({ name: `${name} / ${value}`, available: null, price: null }))),
    image: https(row.image),
    path: row.url,
    summary: row.summary,
  };
}

/** The pages of `due` together, within the time. A late page still saves what it says, for the next question. */
async function confirm(scope: ChatScope, rows: Row[], due: Row[], { get, waitMs = WAIT_MS }: PageDeps): Promise<ProductFact[]> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<Shown>((resolve) => (timer = setTimeout(() => resolve(UNCONFIRMED), waitMs)));
  const facts = await Promise.all(
    rows.map(async (row) => {
      const saved: Shown = { ...row, price: number(row.price), listPrice: number(row.listPrice) };
      const looking = row.fresh || row.pricedOn
        ? saved
        : due.includes(row)
          ? lookAgain(scope, row, get).catch(() => {
              console.error("[store_chat] a product was not checked again");
              return UNCONFIRMED;
            })
          : UNCONFIRMED;
      const shown = await Promise.race([looking, late]);
      return shown === "gone" ? null : toFact(row, shown);
    }),
  );
  clearTimeout(timer);
  return facts.filter((fact) => fact !== null);
}

export async function findSiteProducts(scope: ChatScope, query: ProductQuery, deps: PageDeps): Promise<ProductFact[]> {
  const rows = await searchTwice(query, (wanted, loose) => readRows(scope, { query: wanted, loose }));
  // The others can still be compared and opened, only without a price.
  const facts = await confirm(scope, rows, rows.filter(toCheck).slice(0, MAX_CHECKED), deps);
  const { maxPrice } = query;
  return maxPrice === undefined ? facts : facts.filter(({ price }) => price === null || price <= maxPrice);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function readSiteProducts(scope: ChatScope, ids: readonly string[], deps: PageDeps): Promise<ProductFact[]> {
  const wanted = [...new Set(ids)].filter((id) => UUID.test(id));
  if (!wanted.length) return [];
  const rows = await readRows(scope, { ids: wanted });
  return confirm(scope, rows, rows.filter(toCheck).slice(-MAX_REOPENED), deps);
}
