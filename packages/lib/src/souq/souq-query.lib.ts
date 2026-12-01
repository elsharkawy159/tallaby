import { normalizeSubdomain, validateSubdomain } from "../storefront/index";
import type { SouqQuery, SouqSort } from "./souq.types";

export const SOUQ_MAX_PAGE = 100;

const MAX_Q_LENGTH = 64;
const MAX_STORES = 10;
const MAX_DEPT_LENGTH = 100;
/** Category slugs: letters (any script), digits, `-` and `_`. */
const DEPT_PATTERN = /^[\p{L}\p{N}_-]+$/u;
const MAX_PRICE = 100_000_000;
const SORTS: readonly SouqSort[] = [
  "relevance",
  "newest",
  "price_asc",
  "price_desc",
  "best_selling",
  "top_rated",
];

type ParamsInput = URLSearchParams | Record<string, string | string[] | undefined>;

function getAll(params: ParamsInput, key: string): string[] {
  if (params instanceof URLSearchParams) return params.getAll(key);
  const v = params[key];
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

function getOne(params: ParamsInput, key: string): string | null {
  return getAll(params, key)[0] ?? null;
}

function wholeNumber(raw: string | null): number | null {
  if (raw === null || !/^\d+(\.\d+)?$/.test(raw.trim())) return null;
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) && n >= 0 && n <= MAX_PRICE ? n : null;
}

export function parseSouqQuery(params: ParamsInput): SouqQuery {
  const rawQ = getOne(params, "q")?.trim().slice(0, MAX_Q_LENGTH).trim() ?? "";

  const deptRaw = getOne(params, "dept")?.trim() ?? "";
  const dept = deptRaw.length <= MAX_DEPT_LENGTH && DEPT_PATTERN.test(deptRaw) ? deptRaw : null;

  const stores: string[] = [];
  for (const value of getAll(params, "store")) {
    const sub = normalizeSubdomain(value);
    if (validateSubdomain(sub) !== null || stores.includes(sub)) continue;
    stores.push(sub);
    if (stores.length >= MAX_STORES) break;
  }

  let priceMin = wholeNumber(getOne(params, "min"));
  let priceMax = wholeNumber(getOne(params, "max"));
  if (priceMin !== null && priceMax !== null && priceMax < priceMin) {
    [priceMin, priceMax] = [priceMax, priceMin];
  }

  const rating = getOne(params, "rating");
  const minRating = rating === "3" ? 3 : rating === "4" ? 4 : null;

  const sortRaw = getOne(params, "sort");
  const sort = SORTS.find((s) => s === sortRaw) ?? "relevance";

  const pageRaw = Number(getOne(params, "page"));
  const page = Number.isFinite(pageRaw)
    ? Math.min(SOUQ_MAX_PAGE, Math.max(1, Math.floor(pageRaw)))
    : 1;

  return {
    q: rawQ === "" ? null : rawQ,
    dept,
    stores,
    priceMin,
    priceMax,
    minRating,
    onSale: getOne(params, "sale") === "1",
    inStock: getOne(params, "stock") === "1",
    sort,
    page,
  };
}

/** Omits defaults. Key order: q, dept, store..., min, max, rating, sale, stock, sort, page. */
export function souqQueryToSearchParams(query: SouqQuery): URLSearchParams {
  const p = new URLSearchParams();
  if (query.q) p.set("q", query.q);
  if (query.dept) p.set("dept", query.dept);
  for (const s of query.stores) p.append("store", s);
  if (query.priceMin !== null) p.set("min", String(query.priceMin));
  if (query.priceMax !== null) p.set("max", String(query.priceMax));
  if (query.minRating !== null) p.set("rating", String(query.minRating));
  if (query.onSale) p.set("sale", "1");
  if (query.inStock) p.set("stock", "1");
  if (query.sort !== "relevance") p.set("sort", query.sort);
  if (query.page > 1) p.set("page", String(query.page));
  return p;
}

/** True only for the default query (no filters, no search, first page). */
export function isIndexableSouqQuery(query: SouqQuery): boolean {
  return souqQueryToSearchParams(query).toString() === "";
}
