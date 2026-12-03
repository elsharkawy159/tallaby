/**
 * Store categories as a tree (ROADMAP.md F-95, F-125; 0171, 0201): a category
 * may sit in another one, up to `MAX_CATEGORY_DEPTH` levels. Pure helpers
 * shared by the dashboard, the storefront and every category-scoped rule, so
 * they all agree on the order and on what "this category" covers: itself and
 * everything inside it. SQL versions: `category-tree.server.ts`.
 *
 * Every helper is safe on bad data: an item whose parent isn't in the list, or
 * that sits in a loop, counts as a main category, and nothing is ever dropped.
 */

/** Main category (level 1) down to level 5. The trigger in 0201 enforces it too. */
export const MAX_CATEGORY_DEPTH = 5;

export type CategoryTreeItem = { id: string; parentId: string | null; position: number };
type Node = Pick<CategoryTreeItem, "id" | "parentId">;

/** Each item's parent id in this list; null for a main category, a missing parent or a link that closes a loop. */
export function categoryParents(items: readonly Node[]): Map<string, string | null> {
  const raw = new Map(items.map((item) => [item.id, item.parentId]));
  const parents = new Map<string, string | null>();
  for (const { id } of items) {
    const walked = new Set<string>();
    // Stops at an item already done: its way up ends at a main category.
    for (let at: string | null = id; at !== null && !parents.has(at); ) {
      walked.add(at);
      const next: string | null = raw.get(at) ?? null;
      const parent: string | null = next !== null && raw.has(next) && !walked.has(next) ? next : null;
      parents.set(at, parent);
      at = parent;
    }
  }
  return parents;
}

/** Each category's direct children, in the list's order; key null: the main categories. */
function childrenOf<T extends Node>(items: readonly T[]): Map<string | null, T[]> {
  const parents = categoryParents(items);
  const children = new Map<string | null, T[]>();
  for (const item of items) {
    const parent = parents.get(item.id) ?? null;
    const list = children.get(parent);
    if (list) list.push(item);
    else children.set(parent, [item]);
  }
  return children;
}

/**
 * The list in tree order: each category, then everything inside it, siblings
 * by position. Ties keep the input order (sort is stable), so pass items
 * ordered by (position, created_at) as the database reads them. With no
 * parents this is just the position order.
 */
export function flattenCategoryTree<T extends CategoryTreeItem>(items: readonly T[]): T[] {
  const children = childrenOf(items);
  const out: T[] = [];
  const walk = (parent: string | null) => {
    for (const item of (children.get(parent) ?? []).sort((a, b) => a.position - b.position)) {
      out.push(item);
      walk(item.id);
    }
  };
  walk(null);
  return out;
}

/** The category and everything inside it, in the list's order: what a category scope covers. Unknown id: `[id]`. */
export function categoryWithDescendants(id: string, items: readonly Node[]): string[] {
  const children = childrenOf(items);
  const out: string[] = [];
  const walk = (at: string) => {
    out.push(at);
    for (const child of children.get(at) ?? []) walk(child.id);
  };
  walk(id);
  return out;
}

function chainIn(id: string, parents: ReadonlyMap<string, string | null>): string[] {
  const chain = [id];
  for (let at = parents.get(id) ?? null; at !== null; at = parents.get(at) ?? null) chain.push(at);
  return chain;
}

/** The category, then each category it sits in, nearest first: `[id, parent, …, main]`. Unknown id: `[id]`. */
export function categoryParentChain(id: string, items: readonly Node[]): string[] {
  return chainIn(id, categoryParents(items));
}

/** Each category's way from its main category down to itself, for "Main › Sub › Sub" labels. */
export function categoryPaths<T extends Node>(items: readonly T[]): Map<string, T[]> {
  const byId = new Map(items.map((item) => [item.id, item]));
  const parents = categoryParents(items);
  return new Map(
    items.map((item) => [
      item.id,
      chainIn(item.id, parents)
        .reverse()
        .map((id) => byId.get(id)!),
    ]),
  );
}

/** Levels a category takes with everything inside it: 1 when it holds no categories. */
export function categoryHeight(id: string, items: readonly Node[]): number {
  const parents = categoryParents(items);
  const level = chainIn(id, parents).length;
  return Math.max(...categoryWithDescendants(id, items).map((at) => chainIn(at, parents).length)) - level + 1;
}

/**
 * Whether `id` (null: a new category) may sit in `parentId` (null: a main
 * category): the parent is in the list, isn't `id` or inside it, and the whole
 * branch still fits in `MAX_CATEGORY_DEPTH` levels.
 */
export function canPlaceCategory(items: readonly Node[], id: string | null, parentId: string | null): boolean {
  if (parentId === null) return true;
  if (!items.some((item) => item.id === parentId)) return false;
  const chain = categoryParentChain(parentId, items);
  if (id !== null && chain.includes(id)) return false;
  return chain.length + (id === null ? 1 : categoryHeight(id, items)) <= MAX_CATEGORY_DEPTH;
}
