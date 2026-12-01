import type { SouqCategoryNode } from "@workspace/lib/souq";
import { souqCategoryLinkTarget } from "@workspace/lib/souq";
import { souqCategoryHref, type SouqLocale } from "./souq-links.lib";

export type SouqNavItem = {
  id: string;
  /** The category's own slug (the search scope's `dept` value); `href` may point at a child. */
  slug: string;
  label: string;
  href: string;
  /** Listed products in the whole subtree. */
  count: number;
  children: SouqNavItem[];
};

/** Name in the page locale, falling back to the other one. */
export function souqCategoryName(node: Pick<SouqCategoryNode, "name" | "nameAr">, locale: SouqLocale): string {
  const primary = locale === "ar" ? node.nameAr : node.name;
  const other = locale === "ar" ? node.name : node.nameAr;
  return primary?.trim() || other?.trim() || "";
}

function toItem(node: SouqCategoryNode, locale: SouqLocale, depth: number): SouqNavItem {
  return {
    id: node.id,
    slug: node.slug,
    label: souqCategoryName(node, locale),
    href: souqCategoryHref(locale, souqCategoryLinkTarget(node).slug),
    count: node.totalCount,
    // Two levels below the department; deeper levels stay behind their category page.
    children: depth < 2 ? node.children.map((c) => toItem(c, locale, depth + 1)) : [],
  };
}

/**
 * Roots of the category tree as navigation items (public fields only), most
 * products first (the tree's own order).
 */
export function souqDepartments(roots: SouqCategoryNode[], locale: SouqLocale): SouqNavItem[] {
  return roots.map((r) => toItem(r, locale, 0));
}

/**
 * The phone drawer's data: each department with its direct sub-categories only
 * (one drill-down level; deeper levels are on the category pages), so the
 * drawer adds half the links the desktop mega menu has.
 */
export function souqDrawerDepartments(departments: SouqNavItem[]): SouqNavItem[] {
  return departments.map((d) => ({ ...d, children: d.children.map((c) => ({ ...c, children: [] })) }));
}

/**
 * The department row wraps on purpose (one visible line, the rest hidden):
 * given each item's `offsetTop`, the index of the first item on a later line,
 * or `tops.length` when everything fits. Those items go under "More".
 */
export function souqOverflowStart(tops: readonly number[]): number {
  if (tops.length === 0) return 0;
  const first = tops[0]!;
  // A pixel of rounding between items on the same line is not a new line.
  const index = tops.findIndex((top) => top - first > 1);
  return index === -1 ? tops.length : index;
}
