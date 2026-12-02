import type { SouqCategoryFirstPhoto, SouqCategoryNode, SouqTaxonomyRow } from "./souq.types";

/** A category with fewer products than this (whole subtree) is "thin". */
export const SOUQ_THIN_CATEGORY_MIN = 6;

function compareNodes(a: SouqCategoryNode, b: SouqCategoryNode): number {
  if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
  return (a.nameAr ?? "").localeCompare(b.nameAr ?? "", "ar");
}

/** The older of two first photos (`created_at`, then product id, as the SQL orders them). */
function olderPhoto(a: SouqCategoryFirstPhoto | null, b: SouqCategoryFirstPhoto | null): SouqCategoryFirstPhoto | null {
  if (!a) return b;
  if (!b) return a;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? a : b;
  return a.productId <= b.productId ? a : b;
}

/**
 * Builds the tree from flat rows. A row whose parent is missing becomes a root;
 * rows only reachable through a cycle are dropped. Categories whose subtree has
 * no products are left out. Each node's `image` is its own `imageUrl`, else the
 * oldest of `firstPhotos` in its shown subtree (`souqCategoryStatsSql`).
 */
export function buildSouqCategoryTree(
  rows: SouqTaxonomyRow[],
  directCounts: ReadonlyMap<string, number>,
  firstPhotos: ReadonlyMap<string, SouqCategoryFirstPhoto> = new Map(),
): SouqCategoryNode[] {
  const ids = new Set(rows.map((r) => r.id));
  const byParent = new Map<string | null, SouqTaxonomyRow[]>();
  for (const row of rows) {
    const key = row.parentId !== null && ids.has(row.parentId) ? row.parentId : null;
    const list = byParent.get(key);
    if (list) list.push(row);
    else byParent.set(key, [row]);
  }

  const visited = new Set<string>();
  // Each built node with the oldest product photo of its shown subtree.
  const build = (row: SouqTaxonomyRow): { node: SouqCategoryNode; photo: SouqCategoryFirstPhoto | null } | null => {
    if (visited.has(row.id)) return null;
    visited.add(row.id);
    const directCount = directCounts.get(row.id) ?? 0;
    let photo = directCount > 0 ? (firstPhotos.get(row.id) ?? null) : null;
    const children: SouqCategoryNode[] = [];
    for (const child of byParent.get(row.id) ?? []) {
      const built = build(child);
      if (built && built.node.totalCount > 0) {
        children.push(built.node);
        photo = olderPhoto(photo, built.photo);
      }
    }
    children.sort(compareNodes);
    const totalCount = children.reduce((sum, c) => sum + c.totalCount, directCount);
    const image = row.imageUrl
      ? { key: row.imageUrl, bucket: "categories" as const }
      : photo
        ? { key: photo.imageKey, bucket: "products" as const }
        : null;
    return { node: { ...row, directCount, totalCount, image, children }, photo };
  };

  const roots: SouqCategoryNode[] = [];
  for (const row of byParent.get(null) ?? []) {
    const built = build(row);
    if (built && built.node.totalCount > 0) roots.push(built.node);
  }
  return roots.sort(compareNodes);
}

/**
 * The oldest of `photos` (a map by direct category id) over a node's whole
 * subtree, or null. Used where the photos come from one store (store page).
 */
export function souqSubtreePhoto(
  node: SouqCategoryNode,
  photos: ReadonlyMap<string, SouqCategoryFirstPhoto>,
): SouqCategoryFirstPhoto | null {
  let best = photos.get(node.id) ?? null;
  for (const child of node.children) best = olderPhoto(best, souqSubtreePhoto(child, photos));
  return best;
}

/** Where a link to this category should point: skips empty single-child wrappers. */
export function souqCategoryLinkTarget(node: SouqCategoryNode): SouqCategoryNode {
  let current = node;
  while (current.directCount === 0 && current.children.length === 1) {
    current = current.children[0]!;
  }
  return current;
}

export function souqDescendantIds(node: SouqCategoryNode): string[] {
  const out: string[] = [node.id];
  for (const child of node.children) out.push(...souqDescendantIds(child));
  return out;
}

export function findSouqCategory(
  roots: SouqCategoryNode[],
  slug: string,
): { node: SouqCategoryNode; path: SouqCategoryNode[] } | null {
  const walk = (
    nodes: SouqCategoryNode[],
    path: SouqCategoryNode[],
  ): { node: SouqCategoryNode; path: SouqCategoryNode[] } | null => {
    for (const node of nodes) {
      const here = [...path, node];
      if (node.slug === slug) return { node, path: here };
      const found = walk(node.children, here);
      if (found) return found;
    }
    return null;
  };
  return walk(roots, []);
}

export function isThinSouqCategory(node: SouqCategoryNode): boolean {
  return node.totalCount < SOUQ_THIN_CATEGORY_MIN;
}
