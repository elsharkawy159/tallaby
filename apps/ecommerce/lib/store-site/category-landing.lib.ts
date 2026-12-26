/**
 * A store category's page on a storefront (F-95e, owner 2026-12-02; F-125: at
 * any level): the link of a category that holds others
 * (`/products?category=<key>`) lists the ones directly in it, and a category
 * that holds none lists its products. `&view=all` lists every product of the
 * category, which also reaches the products that sit in it directly. Pure, so
 * the routes, the catalog links and the SEO text agree on which page is drawn.
 */
import { categoryParentChain } from "@workspace/lib/store-sites/category-tree";
import { shopFilterCount, type ShopFilters } from "./shop-filters.lib";

type CategoryNode = { key: string; childKeys: readonly string[] };
type LinkedNode = { key: string; parentKey?: string | null };

type CatalogState = { category?: string; brand?: string; search?: string; sort?: string; page: number; filters?: ShopFilters };

/** The `view` value that lists a category's products instead of the categories in it. */
export const CATEGORY_VIEW_ALL = "all";

/** The categories directly in it that this store shows, in the seller's order. */
export function subCategoriesOf<T extends CategoryNode>(category: T | undefined, categories: readonly T[]): T[] {
  if (!category?.childKeys.length) return [];
  const byKey = new Map(categories.map((c) => [c.key, c]));
  return category.childKeys.flatMap((key) => byKey.get(key) ?? []);
}

/** From its main category down to itself: `[main, …, category]`. Empty for a key that isn't in the list. */
export function categoryTrail<T extends LinkedNode>(key: string | undefined, categories: readonly T[]): T[] {
  const byKey = new Map(categories.map((c) => [c.key, c]));
  if (!key || !byKey.has(key)) return [];
  return categoryParentChain(
    key,
    categories.map((c) => ({ id: c.key, parentId: c.parentKey ?? null })),
  )
    .reverse()
    .map((id) => byKey.get(id)!);
}

/**
 * The chips above a product list: "all in" a category and the ones directly in
 * it. The open category when it holds others, else the one it sits in (so a
 * shopper moves between it and its siblings); null when there is neither.
 */
export function categoryChips<T extends CategoryNode & LinkedNode>(key: string | undefined, categories: readonly T[]): { all: T; categories: T[] } | null {
  const trail = categoryTrail(key, categories);
  for (const all of [trail.at(-1), trail.at(-2)]) {
    const inside = subCategoriesOf(all, categories);
    if (all && inside.length) return { all, categories: inside };
  }
  return null;
}

/** A row of the filter column's category list. `all`: the link lists every product of the category. */
export type CategoryRow<T> = { category: T; depth: number; all: boolean; current: boolean };

/**
 * The filter column's category list (F-154f): the main categories, or the way
 * down to the open one and then what `categoryChips` shows (its own
 * categories, else its siblings). Empty when there is nothing to move between.
 */
export function categoryRows<T extends CategoryNode & LinkedNode>(key: string | undefined, categories: readonly T[]): CategoryRow<T>[] {
  const chips = categoryChips(key, categories);
  if (!chips) {
    const mains = categories.filter((c) => !c.parentKey);
    return mains.length > 1 ? mains.map((category) => ({ category, depth: 0, all: false, current: category.key === key })) : [];
  }
  const above = categoryTrail(chips.all.key, categories);
  return [
    ...above.map((category, depth) => ({ category, depth, all: category.key === chips.all.key, current: category.key === key })),
    ...chips.categories.map((category) => ({ category, depth: above.length, all: false, current: category.key === key })),
  ];
}

/**
 * Whether the request lists products of a category that holds others: asked
 * for with `view=all`, or narrowed in a way only products answer (a search, a
 * brand, a filter, a sort or a later page, so links made before this page keep working).
 * False for every other category.
 */
export function listsAllOfMainCategory(categories: readonly CategoryNode[], state: CatalogState, view: string | undefined): boolean {
  const active = categories.find((c) => c.key === state.category);
  if (!subCategoriesOf(active, categories).length) return false;
  return view === CATEGORY_VIEW_ALL || Boolean(state.search || state.brand || state.sort) || state.page > 1 || Boolean(state.filters && shopFilterCount(state.filters));
}

/**
 * Whether the page is the category's own landing page, which carries its
 * description (F-165): its first page, not `view=all` or a narrowed list.
 */
export function isCategoryLanding(query: Omit<CatalogState, "sort"> & { all?: boolean }): boolean {
  return Boolean(query.category) && !query.all && !query.brand && !query.search && query.page <= 1 && !(query.filters && shopFilterCount(query.filters));
}

/** The categories the page shows instead of products; empty when it lists products. */
export function landingSubCategories<T extends CategoryNode>(categories: readonly T[], query: { category?: string; all?: boolean }): T[] {
  if (query.all) return [];
  return subCategoriesOf(
    categories.find((c) => c.key === query.category),
    categories,
  );
}
