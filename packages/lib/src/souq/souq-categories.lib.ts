import type { SouqCategoryNode, SouqTaxonomyRow } from "./souq.types";

/** A category with fewer products than this (whole subtree) is "thin". */
export const SOUQ_THIN_CATEGORY_MIN = 6;

function compareNodes(a: SouqCategoryNode, b: SouqCategoryNode): number {
  if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
  return (a.nameAr ?? "").localeCompare(b.nameAr ?? "", "ar");
}

/**
 * Builds the tree from flat rows. A row whose parent is missing becomes a root;
 * rows only reachable through a cycle are dropped. Categories whose subtree has
 * no products are left out.
 */
export function buildSouqCategoryTree(
  rows: SouqTaxonomyRow[],
  directCounts: ReadonlyMap<string, number>,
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
  const build = (row: SouqTaxonomyRow): SouqCategoryNode | null => {
    if (visited.has(row.id)) return null;
    visited.add(row.id);
    const directCount = directCounts.get(row.id) ?? 0;
    const children: SouqCategoryNode[] = [];
    for (const child of byParent.get(row.id) ?? []) {
      const node = build(child);
      if (node && node.totalCount > 0) children.push(node);
    }
    children.sort(compareNodes);
    const totalCount = children.reduce((sum, c) => sum + c.totalCount, directCount);
    return { ...row, directCount, totalCount, children };
  };

  const roots: SouqCategoryNode[] = [];
  for (const row of byParent.get(null) ?? []) {
    const node = build(row);
    if (node && node.totalCount > 0) roots.push(node);
  }
  return roots.sort(compareNodes);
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
