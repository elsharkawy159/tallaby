/**
 * What the /products filter form draws (F-154f): the choices of `ShopFacets`
 * with their names, which are picked, and the fields that carry the rest of
 * the page's query. Pure and serialisable: the form is a client component.
 */
import type { StoreQuery } from "@/components/store-page/store-products";
import { CATEGORY_VIEW_ALL } from "./category-landing.lib";
import { NO_SHOP_FILTERS, shopFilterCount, type ShopFacets, type ShopFilters } from "./shop-filters.lib";

export type FilterChoice = { value: string; label: string; count: number; checked: boolean; hex?: string | null };

export type ShopFilterView = {
  /** The query's other fields, and the picks the list offers no choice for: a change must not drop them. */
  hidden: [name: string, value: string][];
  /** The range in the list; null bounds when it offers none but a price is picked. */
  price: { min: number | null; max: number | null; from: number | null; to: number | null } | null;
  colors: FilterChoice[];
  sizes: FilterChoice[];
  brands: FilterChoice[];
  rating: { picked: 3 | 4 | null; count3: number; count4: number } | null;
  sale: { count: number; checked: boolean } | null;
  stock: { count: number; checked: boolean } | null;
  /** How many picks are on, the page's one brand included. */
  picked: number;
};

/** The picks in force, the page's one brand (`query.brand`) included. */
export function pickedFilters(query: Pick<StoreQuery, "brand" | "filters">): ShopFilters {
  const filters = query.filters ?? NO_SHOP_FILTERS;
  return query.brand ? { ...filters, brands: [query.brand] } : filters;
}

/** A seller-typed colour goes into a style attribute: only a hex is let through. */
export function safeHex(hex: string | null | undefined): string | null {
  return hex && /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(hex) ? hex : null;
}

/** Null when there is nothing to choose. `query` carries the applied filters only. */
export function shopFilterView(query: StoreQuery, facets: ShopFacets | null, brandNames: ReadonlyMap<string, string>): ShopFilterView | null {
  if (!facets) return null;
  const picks = pickedFilters(query);
  const choices = (list: { key: string; label?: string; count: number; hex?: string | null }[], picked: string[]): FilterChoice[] =>
    list.map((c) => ({ value: c.key, label: c.label ?? c.key, count: c.count, checked: picked.includes(c.key), ...("hex" in c && { hex: safeHex(c.hex) }) }));
  const colors = choices(facets.colors, picks.colors);
  const sizes = choices(facets.sizes, picks.sizes);
  const brands = choices(
    facets.brands.flatMap((b) => {
      const label = brandNames.get(b.key);
      return label ? [{ ...b, label }] : [];
    }),
    picks.brands,
  );

  const hidden: ShopFilterView["hidden"] = [];
  if (query.category) hidden.push(["category", query.category]);
  if (query.category && query.all) hidden.push(["view", CATEGORY_VIEW_ALL]);
  if (query.search) hidden.push(["search", query.search]);
  if (query.sort) hidden.push(["sort", query.sort]);
  const keep = (name: string, picked: string[], shown: FilterChoice[]) => {
    for (const value of picked) if (!shown.some((c) => c.value === value)) hidden.push([name, value]);
  };
  keep("color", picks.colors, colors);
  keep("size", picks.sizes, sizes);
  keep("brand", picks.brands, brands);

  const priced = picks.min !== null || picks.max !== null;
  const view: ShopFilterView = {
    hidden,
    price: facets.price || priced ? { min: facets.price?.min ?? null, max: facets.price?.max ?? null, from: picks.min, to: picks.max } : null,
    colors,
    sizes,
    brands,
    rating: facets.rating3 > 0 || picks.rating !== null ? { picked: picks.rating, count3: facets.rating3, count4: facets.rating4 } : null,
    sale: facets.sale > 0 || picks.sale ? { count: facets.sale, checked: picks.sale } : null,
    stock: facets.stock > 0 || picks.stock ? { count: facets.stock, checked: picks.stock } : null,
    picked: shopFilterCount(picks),
  };
  const any = view.price || colors.length || sizes.length || brands.length || view.rating || view.sale || view.stock;
  return any ? view : null;
}

export type AppliedFilter = { key: string; kind: "price" | "color" | "size" | "brand" | "rating" | "sale" | "stock"; value: string; without: ShopFilters };

/** One entry per pick, each with the picks that stay when it is removed. */
export function appliedFilters(picks: ShopFilters): AppliedFilter[] {
  const drop = (list: string[], value: string) => list.filter((v) => v !== value);
  const out: AppliedFilter[] = [];
  if (picks.min !== null || picks.max !== null) out.push({ key: "price", kind: "price", value: "", without: { ...picks, min: null, max: null } });
  for (const v of picks.colors) out.push({ key: `color:${v}`, kind: "color", value: v, without: { ...picks, colors: drop(picks.colors, v) } });
  for (const v of picks.sizes) out.push({ key: `size:${v}`, kind: "size", value: v, without: { ...picks, sizes: drop(picks.sizes, v) } });
  for (const v of picks.brands) out.push({ key: `brand:${v}`, kind: "brand", value: v, without: { ...picks, brands: drop(picks.brands, v) } });
  if (picks.rating !== null) out.push({ key: "rating", kind: "rating", value: String(picks.rating), without: { ...picks, rating: null } });
  if (picks.sale) out.push({ key: "sale", kind: "sale", value: "", without: { ...picks, sale: false } });
  if (picks.stock) out.push({ key: "stock", kind: "stock", value: "", without: { ...picks, stock: false } });
  return out;
}
