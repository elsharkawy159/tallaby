/**
 * Listing filters of Tallaby Souq as links (design proposal §5, F-118d): the
 * applied-filter chips with their "remove" URLs, "clear all", and the quick
 * price ranges. Pure. Every change is a plain URL navigation back to page 1;
 * the parsed `SouqQuery` stays the only source of truth.
 */

import { souqQueryToSearchParams, type SouqQuery } from "@workspace/lib/souq";
import { souqHref, type SouqLocale } from "./souq-links.lib";

export type SouqAppliedFilter =
  | { kind: "store"; key: string; name: string; href: string }
  | { kind: "price"; key: string; min: number | null; max: number | null; href: string }
  | { kind: "rating"; key: string; rating: 3 | 4; href: string }
  | { kind: "sale"; key: string; href: string }
  | { kind: "stock"; key: string; href: string };

/** The same listing with `next` applied, on page 1. */
export function souqListingHref(query: SouqQuery, next: Partial<SouqQuery>, basePath: string, locale: SouqLocale): string {
  return souqHref(locale, basePath, souqQueryToSearchParams({ ...query, ...next, page: 1 }));
}

/**
 * One chip per applied filter (each store is its own chip; price is one chip
 * for min and max). Removing one keeps every other filter, the search and the
 * sort, and goes back to page 1. Store names come from the facets; a store
 * missing there shows its subdomain.
 */
export function souqAppliedFilters(
  query: SouqQuery,
  input: { basePath: string; locale: SouqLocale; storeNames?: ReadonlyMap<string, string> },
): SouqAppliedFilter[] {
  const href = (next: Partial<SouqQuery>) => souqListingHref(query, next, input.basePath, input.locale);
  const out: SouqAppliedFilter[] = [];
  for (const sub of query.stores) {
    out.push({
      kind: "store",
      key: `store:${sub}`,
      name: input.storeNames?.get(sub) ?? sub,
      href: href({ stores: query.stores.filter((s) => s !== sub) }),
    });
  }
  if (query.priceMin !== null || query.priceMax !== null) {
    out.push({
      kind: "price",
      key: "price",
      min: query.priceMin,
      max: query.priceMax,
      href: href({ priceMin: null, priceMax: null }),
    });
  }
  if (query.minRating !== null) {
    out.push({ kind: "rating", key: "rating", rating: query.minRating, href: href({ minRating: null }) });
  }
  if (query.onSale) out.push({ kind: "sale", key: "sale", href: href({ onSale: false }) });
  if (query.inStock) out.push({ kind: "stock", key: "stock", href: href({ inStock: false }) });
  return out;
}

/** "Clear all": no filters, but the search words, the department scope and the sort stay. */
export function souqClearFiltersHref(query: SouqQuery, basePath: string, locale: SouqLocale): string {
  return souqListingHref(
    query,
    { stores: [], priceMin: null, priceMax: null, minRating: null, onSale: false, inStock: false },
    basePath,
    locale,
  );
}

export type SouqPriceRange = { min: number | null; max: number | null };

/** 1, 2, 2.5, 5 × 10ⁿ: prices shoppers read at a glance. */
function niceRound(value: number): number {
  const mag = 10 ** Math.floor(Math.log10(value));
  const steps = [1, 2, 2.5, 5, 10].map((s) => s * mag);
  return steps.reduce((best, s) => (Math.abs(s - value) < Math.abs(best - value) ? s : best), steps[0]!);
}

/**
 * Up to four quick price ranges from a listing's price range (its facets, so
 * they don't move as the shopper filters): "up to A", "A–B", "B–C", "C and
 * up". The cut points split the range evenly on a log scale (prices spread
 * that way) and are rounded to nice numbers; repeated or out-of-range points
 * are dropped. A narrow range (under 2× or 20 جنيه) gets none.
 */
export function souqQuickPriceRanges(range: { min: number; max: number } | null): SouqPriceRange[] {
  if (!range || !Number.isFinite(range.min) || !Number.isFinite(range.max)) return [];
  const lo = Math.max(1, Math.floor(range.min));
  const hi = Math.ceil(range.max);
  if (hi < lo * 2 || hi - lo < 20) return [];
  const cuts: number[] = [];
  for (const i of [1, 2, 3]) {
    const cut = niceRound(lo * (hi / lo) ** (i / 4));
    if (cut > lo && cut < hi && !cuts.includes(cut)) cuts.push(cut);
  }
  if (cuts.length === 0) return [];
  cuts.sort((a, b) => a - b);
  const out: SouqPriceRange[] = [{ min: null, max: cuts[0]! }];
  for (let i = 1; i < cuts.length; i++) out.push({ min: cuts[i - 1]!, max: cuts[i]! });
  out.push({ min: cuts[cuts.length - 1]!, max: null });
  return out;
}

/** How many filters are applied (the phone "فلترة (2)" button). */
export function souqAppliedFilterCount(query: SouqQuery): number {
  return (
    query.stores.length +
    (query.priceMin !== null || query.priceMax !== null ? 1 : 0) +
    (query.minRating !== null ? 1 : 0) +
    (query.onSale ? 1 : 0) +
    (query.inStock ? 1 : 0)
  );
}
