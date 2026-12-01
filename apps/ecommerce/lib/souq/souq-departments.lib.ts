import type { SouqCategoryNode } from "@workspace/lib/souq";
import { souqCategoryLinkTarget } from "@workspace/lib/souq";
import { souqCategoryHref, type SouqLocale } from "./souq-links.lib";

export type SouqNavItem = {
  id: string;
  label: string;
  href: string;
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
    label: souqCategoryName(node, locale),
    href: souqCategoryHref(locale, souqCategoryLinkTarget(node).slug),
    // Two levels below the department; deeper levels stay behind their category page.
    children: depth < 2 ? node.children.map((c) => toItem(c, locale, depth + 1)) : [],
  };
}

/** Roots of the category tree as department-bar items (public fields only). */
export function souqDepartments(roots: SouqCategoryNode[], locale: SouqLocale): SouqNavItem[] {
  return roots.map((r) => toItem(r, locale, 0));
}
