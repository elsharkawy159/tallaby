import {
  MAX_CATEGORY_DEPTH,
  categoryHeight,
  categoryParents,
  categoryPaths,
  categoryWithDescendants,
  flattenCategoryTree,
} from "@workspace/lib/store-sites/category-tree";
import { sortTaxonomyByLabel, taxonomyLabel, taxonomyMatchKey } from "./categories-brands.lib";

/**
 * The Categories page's tree (ROADMAP.md F-125): pure helpers over the page's
 * list, which is always in tree order (each category, then everything inside
 * it), as `loadSellerTaxonomyList` returns it.
 */

type Node = { id: string; parentId: string | null };
type Named = { name: string; nameAr: string | null };

/** The list in tree order again; `position` overrides an item's place among its siblings. */
function inTreeOrder<T extends Node>(items: readonly T[], position: (item: T, index: number) => number = (_item, index) => index): T[] {
  return flattenCategoryTree(items.map((item, index) => ({ id: item.id, parentId: item.parentId, position: position(item, index), item }))).map(
    (n) => n.item,
  );
}

/** Each category's own products plus those of everything inside it, as `productCount`. */
export function rollUpProductCounts<T extends Node & { ownProductCount: number; productCount?: number }>(
  items: readonly T[],
): (T & { productCount: number })[] {
  const parents = categoryParents(items);
  const totals = new Map(items.map((i) => [i.id, i.ownProductCount]));
  // Tree order: everything inside a category comes after it, so from the end each total is ready before its parent needs it.
  for (const item of [...items].reverse()) {
    const parent = parents.get(item.id) ?? null;
    if (parent !== null) totals.set(parent, totals.get(parent)! + totals.get(item.id)!);
  }
  // An unchanged row stays the same object, so the page doesn't render it again.
  return items.map((i) => {
    const productCount = totals.get(i.id)!;
    return i.productCount === productCount ? (i as T & { productCount: number }) : { ...i, productCount };
  });
}

/** A row on screen. `depth` 0 is a main category; `childCount` counts the ones directly inside. */
export type TreeRowData<T> = { item: T; depth: number; childCount: number };

export function categoryDepths(items: readonly Node[]): Map<string, number> {
  const parents = categoryParents(items);
  const depths = new Map<string, number>();
  for (const { id } of items) {
    const parent = parents.get(id) ?? null;
    depths.set(id, parent === null ? 0 : (depths.get(parent) ?? 0) + 1);
  }
  return depths;
}

/** Every row, or with `open` only those whose way up is open; `closed` shows as closed whatever `open` says (the dragged branch). */
export function treeRows<T extends Node>(items: readonly T[], open: ReadonlySet<string> | null, closed: string | null = null): TreeRowData<T>[] {
  const parents = categoryParents(items);
  const depths = categoryDepths(items);
  const childCounts = new Map<string, number>();
  for (const parent of parents.values()) if (parent !== null) childCounts.set(parent, (childCounts.get(parent) ?? 0) + 1);
  const shown = new Set<string>();
  const rows: TreeRowData<T>[] = [];
  for (const item of items) {
    const parent = parents.get(item.id) ?? null;
    if (parent !== null && !(shown.has(parent) && parent !== closed && (open === null || open.has(parent)))) continue;
    shown.add(item.id);
    rows.push({ item, depth: depths.get(item.id)!, childCount: childCounts.get(item.id) ?? 0 });
  }
  return rows;
}

/**
 * Where `id` (null: a new category) may go, main place (null) included: the
 * same answer as `canPlaceCategory` for each, in one pass over the list.
 */
export function legalParents(items: readonly Node[], id: string | null): Set<string | null> {
  const depths = categoryDepths(items);
  const inside = new Set(id === null ? [] : categoryWithDescendants(id, items));
  const height = id === null ? 1 : categoryHeight(id, items);
  return new Set<string | null>([
    null,
    ...items.filter((i) => !inside.has(i.id) && depths.get(i.id)! + 1 + height <= MAX_CATEGORY_DEPTH).map((i) => i.id),
  ]);
}

/** Where the categories inside a deleted one may go, besides up one level: outside its branch and with room for them. */
export function childTargets(items: readonly Node[], id: string): Set<string> {
  const depths = categoryDepths(items);
  const branch = new Set(categoryWithDescendants(id, items));
  const childHeight = categoryHeight(id, items) - 1;
  const parent = categoryParents(items).get(id) ?? null;
  return new Set(
    items.filter((i) => i.id !== parent && !branch.has(i.id) && depths.get(i.id)! + 1 + childHeight <= MAX_CATEGORY_DEPTH).map((i) => i.id),
  );
}

export type TreeMove = { id: string; parentId: string | null; orderedIds: string[] };

/** The categories in one place, in order. */
export function siblingIds(items: readonly Node[], parentId: string | null): string[] {
  const parents = categoryParents(items);
  return items.filter((i) => (parents.get(i.id) ?? null) === parentId).map((i) => i.id);
}

/** A drop in a visible tree: between which rows (`overId`, above or below it) and how far in. */
export type Drop = { overId: string; below: boolean; depth: number };
export type DropTarget = TreeMove & {
  /** The level the line shows at, and the row it sits under (null: above the first row). */
  depth: number;
  afterId: string | null;
};

/**
 * Where a drop lands, or null when no level at that gap is allowed. The gap
 * gives a range of levels: at least the next row's, at most one inside the row
 * above. `drop.depth` (the pointer's) picks the nearest allowed one. In a
 * closed category the drop goes last.
 */
export function projectDrop<T extends Node>(
  items: readonly T[],
  rows: readonly TreeRowData<T>[],
  id: string,
  drop: Drop,
  legal: ReadonlySet<string | null>,
): DropTarget | null {
  const others = rows.filter((r) => r.item.id !== id);
  // Over its own row: the gap it left.
  const gap =
    drop.overId === id ? rows.findIndex((r) => r.item.id === id) : others.findIndex((r) => r.item.id === drop.overId) + (drop.below ? 1 : 0);
  if (gap < 0 || (drop.overId !== id && !others.some((r) => r.item.id === drop.overId))) return null;
  const above = others[gap - 1];
  const max = above ? above.depth + 1 : 0;
  const min = others[gap]?.depth ?? 0;
  const parents = categoryParents(items);

  /** The category a drop at `depth` goes in: the row above's way up, cut at that level. */
  const parentAt = (depth: number): string | null => {
    if (depth === 0 || !above) return null;
    let at: string | null = above.item.id;
    for (let level = above.depth; level >= depth; level--) at = parents.get(at!) ?? null;
    return at;
  };

  let best: { depth: number; parentId: string | null } | null = null;
  for (let depth = min; depth <= max; depth++) {
    const parentId = parentAt(depth);
    if (!legal.has(parentId)) continue;
    if (!best || Math.abs(depth - drop.depth) < Math.abs(best.depth - drop.depth)) best = { depth, parentId };
  }
  if (!best) return null;

  const place = siblingIds(items, best.parentId).filter((at) => at !== id);
  const inPlace = new Set(place);
  // After the nearest row above that is in the same place; with none: first, or last in a category shown closed.
  const before = others
    .slice(0, gap)
    .reverse()
    .find((r) => inPlace.has(r.item.id))?.item.id;
  const shownInPlace = others.some((r) => inPlace.has(r.item.id));
  const index = before !== undefined ? place.indexOf(before) + 1 : shownInPlace ? 0 : place.length;
  return {
    id,
    parentId: best.parentId,
    orderedIds: [...place.slice(0, index), id, ...place.slice(index)],
    depth: best.depth,
    afterId: above?.item.id ?? null,
  };
}

/** Whether a move leaves everything where it is. */
export function isSamePlace(items: readonly Node[], move: TreeMove): boolean {
  const parent = categoryParents(items).get(move.id) ?? null;
  return parent === move.parentId && siblingIds(items, parent).every((id, index) => id === move.orderedIds[index]);
}

/** The list after a move, counts included. */
export function applyMove<T extends Node & { ownProductCount: number }>(items: readonly T[], move: TreeMove): T[] {
  const order = new Map(move.orderedIds.map((id, index) => [id, index]));
  const moved = items.map((i) => (i.id === move.id ? { ...i, parentId: move.parentId } : i));
  return rollUpProductCounts(inTreeOrder(moved, (item, index) => order.get(item.id) ?? index));
}

/** One step up or down among its siblings, or null at the end. */
export function stepMove(items: readonly Node[], id: string, step: -1 | 1): TreeMove | null {
  const parentId = categoryParents(items).get(id) ?? null;
  const orderedIds = siblingIds(items, parentId);
  const from = orderedIds.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= orderedIds.length) return null;
  [orderedIds[from], orderedIds[to]] = [orderedIds[to]!, orderedIds[from]!];
  return { id, parentId, orderedIds };
}

/** The list with a new category, or one put in another place, last there (where the server puts it). */
export function placeLast<T extends Node & { ownProductCount: number }>(items: readonly T[], item: T): T[] {
  const rest = items.filter((i) => i.id !== item.id);
  return rollUpProductCounts(inTreeOrder([...rest, item]));
}

/** "Sort A–Z" on every level, by the names shown. */
export function sortTreeByLabel<T extends Node & Named>(items: readonly T[], locale: string): T[] {
  const order = new Map(sortTaxonomyByLabel([...items], locale).map((item, index) => [item.id, index]));
  return inTreeOrder(items, (item) => order.get(item.id)!);
}

export const PATH_SEPARATOR = " › ";

/** Each category's way down from its main one, "A › B › C", in the shown language. */
export function pathLabels<T extends Node & Named>(items: readonly T[], locale: string): Map<string, string> {
  return new Map([...categoryPaths(items)].map(([id, path]) => [id, path.map((i) => taxonomyLabel(i, locale)).join(PATH_SEPARATOR)]));
}

/** A category in a picker: its full path as the label, and both languages to search in. */
export type CategoryChoice = { id: string; label: string; search: string };

/** The list's categories for a picker, in tree order; `allowed` leaves the others out. */
export function categoryChoices<T extends Node & Named>(items: readonly T[], locale: string, allowed?: ReadonlySet<string | null>): CategoryChoice[] {
  const labels = pathLabels(items, locale);
  return [...categoryPaths(items)]
    .filter(([id]) => !allowed || allowed.has(id))
    .map(([id, path]) => ({ id, label: labels.get(id)!, search: taxonomyMatchKey(path.map((i) => `${i.name} ${i.nameAr ?? ""}`).join(" ")) }));
}

/** Whether every word typed is in `search` (a `taxonomyMatchKey`), in any order. */
export function matchesSearch(search: string, query: string): boolean {
  return query.split(/\s+/).every((word) => search.includes(taxonomyMatchKey(word)));
}

/** The categories whose own name matches, in tree order. */
export function searchTree<T extends Named>(items: readonly T[], query: string): T[] {
  return items.filter((i) => matchesSearch(taxonomyMatchKey(`${i.name} ${i.nameAr ?? ""}`), query));
}
