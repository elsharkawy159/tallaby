/**
 * Filters of the store's /products page (F-154a): the address query, matching and counts.
 * Pure: no server or database imports, so client components can use it too.
 */
import type { StoreCategoryFilter } from "@workspace/lib/store-sites/catalog-data";
import { NAMED_COLOR_HEX, resolveHexFromName } from "@/lib/variant-colors";

/** A store with fewer shown products than this gets no filters. */
export const SHOP_FILTERS_MIN_PRODUCTS = 8;
/** A store with more shown products than this gets no filters (and no index). */
export const SHOP_INDEX_MAX_PRODUCTS = 5000;

/** Longest colour or size key the address takes; the index leaves longer ones out. */
export const MAX_VALUE_LENGTH = 60;
const MAX_VALUES_PER_GROUP = 20;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ShopFilters = {
  min: number | null;
  max: number | null;
  colors: string[];
  sizes: string[];
  brands: string[];
  rating: 3 | 4 | null;
  sale: boolean;
  stock: boolean;
};

export type ShopIndexVariant = { colors: string[]; sizes: string[]; inStock: boolean };

export type ShopIndexRow = {
  id: string;
  price: number | null;
  onSale: boolean;
  rating: number | null;
  inStock: boolean;
  brandId: string | null;
  sellerCategoryId: string | null;
  categoryId: string | null;
  variants: ShopIndexVariant[];
};

export type ShopIndex = {
  rows: ShopIndexRow[];
  colors: Record<string, { label: string; hex: string | null }>;
  sizes: Record<string, { label: string }>;
};

export type ShopChoice = { key: string; label: string; count: number; hex?: string | null };

export type ShopFacets = {
  colors: ShopChoice[];
  sizes: ShopChoice[];
  brands: { key: string; count: number }[];
  price: { min: number; max: number } | null;
  rating3: number;
  rating4: number;
  sale: number;
  stock: number;
};

export const NO_SHOP_FILTERS: ShopFilters = {
  min: null,
  max: null,
  colors: [],
  sizes: [],
  brands: [],
  rating: null,
  sale: false,
  stock: false,
};

// ---------------------------------------------------------------- keys

function normalise(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** English name per hex: the first English entry of the known-colour list. */
const ENGLISH_NAME_BY_HEX: Map<string, string> = (() => {
  const map = new Map<string, string>();
  for (const [name, hex] of Object.entries(NAMED_COLOR_HEX)) {
    if (/^[a-z]/i.test(name) && !map.has(hex)) map.set(hex, name);
  }
  return map;
})();

/** A stable key for a colour: known names merge across languages, others ignore case and extra spaces. */
export function colorKey(name: string): string {
  const key = normalise(name);
  const hex = resolveHexFromName(key);
  return (hex && ENGLISH_NAME_BY_HEX.get(hex)) || key;
}

const SIZE_ALIASES = new Map([
  ["xxl", "2xl"],
  ["xxxl", "3xl"],
]);

/** A stable key for a size: ignores case and extra spaces; XXL is 2XL and XXXL is 3XL. */
export function sizeKey(name: string): string {
  const key = normalise(name);
  return SIZE_ALIASES.get(key) ?? key;
}

/** `basePath` with a query; the theme preview's own address already carries one (`?edition=`). */
export function withQuery(basePath: string, query: string): string {
  return query ? `${basePath}${basePath.includes("?") ? "&" : "?"}${query}` : basePath;
}

// ------------------------------------------------------------- the query

function list(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function cleanValues(value: string | string[] | undefined, toKey: (v: string) => string, accept?: (v: string) => boolean): string[] {
  const out: string[] = [];
  for (const raw of list(value)) {
    if (typeof raw !== "string" || raw.length > MAX_VALUE_LENGTH) continue;
    const key = toKey(raw);
    if (!key || key.length > MAX_VALUE_LENGTH || (accept && !accept(key)) || out.includes(key)) continue;
    out.push(key);
    if (out.length >= MAX_VALUES_PER_GROUP) break;
  }
  return out;
}

function parsePrice(value: string | string[] | undefined): number | null {
  const raw = list(value)[0];
  if (typeof raw !== "string" || raw.trim() === "") return null;
  // An Arabic keyboard types ٥٠٠.
  const n = Number(raw.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)));
  return Number.isFinite(n) && n >= 0 && n <= 1e9 ? n : null;
}

/** Reads the filters out of the address. Unknown or broken values are ignored, never an error. */
export function parseShopFilters(params: Record<string, string | string[] | undefined>): ShopFilters {
  let min = parsePrice(params.min);
  let max = parsePrice(params.max);
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  const rating = list(params.rating)[0];
  return {
    min,
    max,
    colors: cleanValues(params.color, colorKey),
    sizes: cleanValues(params.size, sizeKey),
    brands: cleanValues(params.brand, (v) => v.trim().toLowerCase(), (v) => UUID_RE.test(v)),
    rating: rating === "3" ? 3 : rating === "4" ? 4 : null,
    sale: list(params.sale)[0] === "1",
    stock: list(params.stock)[0] === "1",
  };
}

/** The address pairs of the filters, in a fixed order. */
export function shopFilterParams(filters: ShopFilters): [string, string][] {
  const out: [string, string][] = [];
  if (filters.min !== null) out.push(["min", String(filters.min)]);
  if (filters.max !== null) out.push(["max", String(filters.max)]);
  for (const c of filters.colors) out.push(["color", c]);
  for (const s of filters.sizes) out.push(["size", s]);
  for (const b of filters.brands) out.push(["brand", b]);
  if (filters.rating !== null) out.push(["rating", String(filters.rating)]);
  if (filters.sale) out.push(["sale", "1"]);
  if (filters.stock) out.push(["stock", "1"]);
  return out;
}

/**
 * The address a filter form's fields ask for, as `storeQueryHref` writes it and
 * from page 1. `fields` are the form's name and value pairs (FormData entries).
 */
export function shopFormHref(basePath: string, fields: Iterable<readonly [string, unknown]>): string {
  const values: Record<string, string[]> = {};
  for (const [name, value] of fields) if (typeof value === "string" && value.trim()) (values[name] ??= []).push(value);
  const filters = parseShopFilters(values);
  const qs = new URLSearchParams();
  const copy = (name: string) => {
    if (values[name]) qs.set(name, values[name][0]!);
  };
  copy("category");
  copy("view");
  const oneBrand = filters.brands.length === 1;
  if (oneBrand) qs.set("brand", filters.brands[0]!);
  for (const [name, value] of shopFilterParams(oneBrand ? { ...filters, brands: [] } : filters)) qs.append(name, value);
  copy("search");
  copy("sort");
  return withQuery(basePath, qs.toString());
}

/** How many picks are on (for "Filters (2)" and the chips): the price range counts once. */
export function shopFilterCount(filters: ShopFilters): number {
  return (
    (filters.min !== null || filters.max !== null ? 1 : 0) +
    filters.colors.length +
    filters.sizes.length +
    filters.brands.length +
    (filters.rating !== null ? 1 : 0) +
    (filters.sale ? 1 : 0) +
    (filters.stock ? 1 : 0)
  );
}

/**
 * The filters a link to another category keeps: colours, sizes, price and
 * brands belong to the products left behind. Undefined when none is left.
 */
export function categoryMoveFilters(filters: ShopFilters | undefined): ShopFilters | undefined {
  if (!filters) return undefined;
  const kept = { ...NO_SHOP_FILTERS, rating: filters.rating, sale: filters.sale, stock: filters.stock };
  return shopFilterCount(kept) ? kept : undefined;
}

// -------------------------------------------------------------- matching

/** Mirrors the `filters.storeCategory` condition of `getProducts` (product-list.server.ts). */
export function inStoreCategory(row: ShopIndexRow, category: StoreCategoryFilter): boolean {
  const { sellerCategoryId, sourceCategoryId, categoryIds, children = [] } = category;
  if (sellerCategoryId) {
    const own = [{ sellerCategoryId, sourceCategoryId }, ...children];
    if (row.sellerCategoryId && own.some((c) => c.sellerCategoryId === row.sellerCategoryId)) return true;
    if (row.sellerCategoryId !== null || row.categoryId === null) return false;
    return own.some((c) => c.sourceCategoryId === row.categoryId);
  }
  return row.sellerCategoryId === null && row.categoryId !== null && categoryIds.includes(row.categoryId);
}

function variantMatches(row: ShopIndexRow, f: ShopFilters): boolean {
  const byColor = f.colors.length > 0;
  const bySize = f.sizes.length > 0;
  if (!byColor && !bySize) return !f.stock || row.inStock;
  if (f.stock && !row.inStock) return false;
  return row.variants.some(
    (v) =>
      (!byColor || v.colors.some((c) => f.colors.includes(c))) &&
      (!bySize || v.sizes.some((s) => f.sizes.includes(s))) &&
      (!f.stock || v.inStock),
  );
}

function rowMatches(row: ShopIndexRow, f: ShopFilters): boolean {
  if (f.min !== null || f.max !== null) {
    if (row.price === null) return false;
    if (f.min !== null && row.price < f.min) return false;
    if (f.max !== null && row.price > f.max) return false;
  }
  if (f.brands.length && (row.brandId === null || !f.brands.includes(row.brandId))) return false;
  if (f.rating !== null && (row.rating === null || row.rating < f.rating)) return false;
  if (f.sale && !row.onSale) return false;
  return variantMatches(row, f);
}

export function matchShopRows(rows: ShopIndexRow[], filters: ShopFilters): ShopIndexRow[] {
  return rows.filter((row) => rowMatches(row, filters));
}

// ---------------------------------------------------------------- facets

const LETTER_SIZES = ["xxs", "xs", "s", "m", "l", "xl", "2xl", "3xl", "4xl", "5xl"];

function sizeRank(key: string): [number, number] {
  const letter = LETTER_SIZES.indexOf(key);
  if (letter >= 0) return [0, letter];
  if (/^\d+(\.\d+)?$/.test(key)) return [1, Number(key)];
  return [2, 0];
}

function compareSizes(a: string, b: string): number {
  const [ga, na] = sizeRank(a);
  const [gb, nb] = sizeRank(b);
  if (ga !== gb) return ga - gb;
  if (na !== nb) return na - nb;
  return a.localeCompare(b);
}

/** Facets for the rows already narrowed to the category and search. A group's counts ignore its own picks. */
export function shopFacets(index: ShopIndex, rows: ShopIndexRow[], filters: ShopFilters): ShopFacets {
  // The rows that pass every group but `reset`, then how many of them pass with `set` too.
  const countWith = (reset: Partial<ShopFilters>, sets: Partial<ShopFilters>[]): number[] => {
    const base = { ...filters, ...reset };
    const candidates = rows.filter((r) => rowMatches(r, base));
    return sets.map((set) => {
      const f = { ...base, ...set };
      return candidates.filter((r) => rowMatches(r, f)).length;
    });
  };

  const choices = (
    all: Map<string, number>,
    group: "colors" | "sizes",
    describe: (key: string) => { label: string; hex?: string | null },
    order: (a: ShopChoice, b: ShopChoice, total: Map<string, number>) => number,
  ): ShopChoice[] => {
    if (all.size < 2) return [];
    const keys = [...all.keys()];
    const counts = countWith({ [group]: [] }, keys.map((key) => ({ [group]: [key] })));
    const picked = new Set(filters[group]);
    const out: ShopChoice[] = [];
    keys.forEach((key, i) => {
      const count = counts[i]!;
      if (count > 0 || picked.has(key)) out.push({ key, count, ...describe(key) });
    });
    return out.sort((a, b) => order(a, b, all));
  };

  const colorTotals = new Map<string, number>();
  const sizeTotals = new Map<string, number>();
  const brandTotals = new Map<string, number>();
  let min = Infinity;
  let max = -Infinity;
  let onSale = 0;
  let inStock = 0;
  let rated3 = 0;
  for (const row of rows) {
    const colors = new Set<string>();
    const sizes = new Set<string>();
    for (const v of row.variants) {
      v.colors.forEach((c) => colors.add(c));
      v.sizes.forEach((s) => sizes.add(s));
    }
    colors.forEach((c) => colorTotals.set(c, (colorTotals.get(c) ?? 0) + 1));
    sizes.forEach((s) => sizeTotals.set(s, (sizeTotals.get(s) ?? 0) + 1));
    if (row.brandId) brandTotals.set(row.brandId, (brandTotals.get(row.brandId) ?? 0) + 1);
    if (row.price !== null) {
      min = Math.min(min, row.price);
      max = Math.max(max, row.price);
    }
    if (row.onSale) onSale += 1;
    if (row.inStock) inStock += 1;
    if (row.rating !== null && row.rating >= 3) rated3 += 1;
  }

  const colorsOut = choices(
    colorTotals,
    "colors",
    (key) => ({ label: index.colors[key]?.label ?? key, hex: index.colors[key]?.hex ?? null }),
    (a, b, total) => (total.get(b.key) ?? 0) - (total.get(a.key) ?? 0) || a.label.localeCompare(b.label),
  );
  const sizesOut = choices(sizeTotals, "sizes", (key) => ({ label: index.sizes[key]?.label ?? key }), (a, b) => compareSizes(a.key, b.key));

  let brandsOut: ShopFacets["brands"] = [];
  if (brandTotals.size >= 2) {
    const keys = [...brandTotals.keys()];
    const counts = countWith({ brands: [] }, keys.map((key) => ({ brands: [key] })));
    const picked = new Set(filters.brands);
    brandsOut = keys
      .map((key, i) => ({ key, count: counts[i]! }))
      .filter((b) => b.count > 0 || picked.has(b.key))
      .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  }

  const showSale = onSale > 0 && onSale < rows.length;
  const showStock = inStock > 0 && inStock < rows.length;
  const [sale] = showSale ? countWith({ sale: false }, [{ sale: true }]) : [0];
  const [stock] = showStock ? countWith({ stock: false }, [{ stock: true }]) : [0];
  const [rating3, rating4] = rated3 > 0 ? countWith({ rating: null }, [{ rating: 3 }, { rating: 4 }]) : [0, 0];

  return {
    colors: colorsOut,
    sizes: sizesOut,
    brands: brandsOut,
    price: Number.isFinite(min) && max >= 2 * min && max > min ? { min, max } : null,
    rating3: rating3!,
    rating4: rating4!,
    sale: sale!,
    stock: stock!,
  };
}

// --------------------------------------------------------------- listing

export type ShopListing = {
  /** The matched products' ids, in no order. Null: no new filter is in force, list as today. */
  ids: string[] | null;
  /** The choices to offer. Null: show no filters. */
  facets: ShopFacets | null;
  /** Products in the category, brand, search and filters. Null when the index can't be read. */
  total: number | null;
  /**
   * The filters in force: `filters` without the colours and sizes the store
   * doesn't have, or none when they can't be applied. Show these as picked,
   * not the address's.
   */
  applied: ShopFilters;
  /** The picked colours' and sizes' names (`color:<key>`, `size:<key>`): a pick the list offers no choice for still has one. */
  labels?: Record<string, string>;
};

/**
 * The listing of the rows a category and a search leave of the index
 * (F-154c). `brandId` is the page's one brand, which counts as a brand pick.
 */
export function shopListing(index: ShopIndex, rows: ShopIndexRow[], filters: ShopFilters, brandId?: string): ShopListing {
  const applied: ShopFilters = {
    ...filters,
    colors: filters.colors.filter((key) => Object.hasOwn(index.colors, key)),
    sizes: filters.sizes.filter((key) => Object.hasOwn(index.sizes, key)),
  };
  const picks = brandId ? { ...applied, brands: [brandId] } : applied;
  const matched = matchShopRows(rows, picks);
  const labels = Object.fromEntries([
    ...applied.colors.map((key) => [`color:${key}`, index.colors[key]!.label]),
    ...applied.sizes.map((key) => [`size:${key}`, index.sizes[key]!.label]),
  ]);
  return {
    ids: shopFilterCount(applied) ? matched.map((row) => row.id) : null,
    facets: index.rows.length < SHOP_FILTERS_MIN_PRODUCTS ? null : shopFacets(index, rows, picks),
    total: matched.length,
    applied,
    labels,
  };
}
