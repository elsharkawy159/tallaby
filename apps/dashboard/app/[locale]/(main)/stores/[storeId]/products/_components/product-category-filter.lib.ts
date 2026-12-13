// The category filter of the seller products list. Pure: the URL value, and the
// dropdown built from rows the server read (products-list.query.ts).
//
// The list's Category column shows the product's store category (F-125) and,
// only when it has none, its Tallaby category (`products.category_id`). The
// filter offers both, so every name in the column can be picked:
// - a store category: its bare id (old `?category=<uuid>` links keep working);
//   it covers everything inside it (category tree, 0171/0201);
// - a Tallaby category: `t:<id>`; it matches products with that category and
//   no store category, exactly the rows that show it.

import { categoryPaths, flattenCategoryTree } from "@workspace/lib/store-sites/category-tree";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const TALLABY_CATEGORY_PREFIX = "t:";

export type CategoryFilter = { kind: "store"; id: string } | { kind: "tallaby"; id: string };
/** `id` is the option value (the URL `?category=`), `name` its label. */
export type ProductsCategoryOption = { id: string; name: string };

type Named = { name: string | null; nameAr: string | null };
export type StoreCategoryRow = Named & { id: string; parentId: string | null };
export type TallabyCategoryRow = Named & { id: string };

/** The URL value, read strictly (it is user input); anything else is "all" (null). */
export function parseCategoryFilter(value: string | null | undefined): CategoryFilter | null {
  const raw = (value ?? "").trim();
  if (UUID.test(raw)) return { kind: "store", id: raw.toLowerCase() };
  if (raw.slice(0, TALLABY_CATEGORY_PREFIX.length).toLowerCase() === TALLABY_CATEGORY_PREFIX) {
    const id = raw.slice(TALLABY_CATEGORY_PREFIX.length);
    if (UUID.test(id)) return { kind: "tallaby", id: id.toLowerCase() };
  }
  return null;
}

/** The canonical URL value of a filter. */
export function categoryFilterValue(filter: CategoryFilter | null): string {
  if (!filter) return "";
  return filter.kind === "store" ? filter.id : `${TALLABY_CATEGORY_PREFIX}${filter.id}`;
}

const nameIn = (row: Named, isArabic: boolean) => ((isArabic ? row.nameAr || row.name : row.name || row.nameAr) ?? "").trim();

/**
 * The dropdown: every store category in tree order, siblings sorted by name for
 * the language, each labelled with its path ("Main › Sub"); then the Tallaby
 * categories shown in the column, sorted by name. A Tallaby category is listed
 * once even if it repeats. Rows with no name in either language are left out
 * (a store category's children still show, under its path).
 */
export function buildCategoryOptions(
  storeRows: readonly StoreCategoryRow[],
  tallabyRows: readonly TallabyCategoryRow[],
  locale: string,
): ProductsCategoryOption[] {
  const isArabic = locale.startsWith("ar");
  const collator = new Intl.Collator(locale);
  const named = storeRows.map((row) => ({ id: row.id, parentId: row.parentId, name: nameIn(row, isArabic) }));
  // flattenCategoryTree orders siblings by position: give it the name order.
  const ranked = [...named].sort((a, b) => collator.compare(a.name, b.name)).map((row, position) => ({ ...row, position }));
  const paths = categoryPaths(ranked);
  const store = flattenCategoryTree(ranked)
    .filter((row) => row.name)
    .map((row) => ({
      id: row.id,
      name: (paths.get(row.id) ?? [row])
        .map((step) => step.name)
        .filter(Boolean)
        .join(" › "),
    }));

  const seen = new Set<string>();
  const tallaby = tallabyRows
    .flatMap((row) => {
      const name = nameIn(row, isArabic);
      if (!name || seen.has(row.id)) return [];
      seen.add(row.id);
      return [{ id: `${TALLABY_CATEGORY_PREFIX}${row.id}`, name }];
    })
    .sort((a, b) => collator.compare(a.name, b.name));

  return [...store, ...tallaby];
}
