/**
 * A main category's page on a storefront (F-95e, owner 2026-12-02): its link
 * (`/products?category=<main>`) lists its sub-categories, and each of those
 * lists its products. `&view=all` lists every product of the main category,
 * which also reaches the products that sit in it directly. Pure, so the
 * routes, the catalog links and the SEO text agree on which page is drawn.
 */

type CategoryNode = { key: string; childKeys: readonly string[] };

type CatalogState = { category?: string; brand?: string; search?: string; sort?: string; page: number };

/** The `view` value that lists a main category's products instead of its sub-categories. */
export const CATEGORY_VIEW_ALL = "all";

/** The category's sub-categories shown in this store, in the seller's order. */
export function subCategoriesOf<T extends CategoryNode>(category: T | undefined, categories: readonly T[]): T[] {
  return category?.childKeys.flatMap((key) => categories.find((c) => c.key === key) ?? []) ?? [];
}

/**
 * Whether the request lists products of a main category that has
 * sub-categories: asked for with `view=all`, or narrowed in a way only
 * products answer (a search, a brand, a sort or a later page, so links made
 * before this page keep working). False for every other category.
 */
export function listsAllOfMainCategory(categories: readonly CategoryNode[], state: CatalogState, view: string | undefined): boolean {
  const active = categories.find((c) => c.key === state.category);
  if (!subCategoriesOf(active, categories).length) return false;
  return view === CATEGORY_VIEW_ALL || Boolean(state.search || state.brand || state.sort) || state.page > 1;
}

/** The sub-categories the page shows instead of products; empty when it lists products. */
export function landingSubCategories<T extends CategoryNode>(categories: readonly T[], query: { category?: string; all?: boolean }): T[] {
  if (query.all) return [];
  return subCategoriesOf(
    categories.find((c) => c.key === query.category),
    categories,
  );
}
