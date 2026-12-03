import { categoryPaths, flattenCategoryTree } from "@workspace/lib/store-sites/category-tree";

export type LabelledCategoryRow = { id: string; name: string | null; nameAr: string | null; parentId: string | null; position: number };

/** Each category's full path in the shown language, "Main › Sub › Sub" (0171, 0201); just its name for a main category. */
export function categoryPathLabels(rows: readonly Omit<LabelledCategoryRow, "position">[], locale: string): Map<string, string> {
  const own = (row: Omit<LabelledCategoryRow, "position">) => (locale === "ar" ? row.nameAr : row.name) || row.name || row.nameAr || "";
  return new Map([...categoryPaths(rows)].map(([id, path]) => [id, path.map(own).filter(Boolean).join(" › ")]));
}

/**
 * A store's categories for a picker: tree order (each category, then
 * everything inside it), each labelled with its full path. Pass the rows
 * ordered by position, as the database reads them.
 */
export function labelStoreCategories(rows: LabelledCategoryRow[], locale: string): Array<{ id: string; name: string }> {
  const labels = categoryPathLabels(rows, locale);
  return flattenCategoryTree(rows).map((row) => ({ id: row.id, name: labels.get(row.id) ?? "" }));
}
