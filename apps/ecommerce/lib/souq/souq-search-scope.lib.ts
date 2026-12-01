/**
 * The search page's department scope (`?dept=<slug>`, design proposal §3). Pure.
 */

import {
  findSouqCategory,
  souqCategoryLinkTarget,
  souqDescendantIds,
  type SouqCategoryNode,
  type SouqQuery,
} from "@workspace/lib/souq";
import type { SouqScope } from "@workspace/lib/souq/server";
import { souqCategoryHref, type SouqLocale } from "./souq-links.lib";

export type SouqSearchScope = {
  /** The department searched in, or null (everything). */
  dept: SouqCategoryNode | null;
  /** The query with an unknown `dept` dropped, so links never carry it on. */
  query: SouqQuery;
  scope: SouqScope;
  /** A scope with no words: that department's own page. */
  redirectTo: string | null;
};

/** A known category narrows the search to its subtree; an unknown slug searches everything. */
export function souqSearchScope(tree: SouqCategoryNode[], query: SouqQuery, locale: SouqLocale): SouqSearchScope {
  const dept = query.dept ? (findSouqCategory(tree, query.dept)?.node ?? null) : null;
  if (!dept) return { dept: null, query: { ...query, dept: null }, scope: {}, redirectTo: null };
  return {
    dept,
    query,
    scope: { categoryIds: souqDescendantIds(dept) },
    redirectTo: query.q ? null : souqCategoryHref(locale, souqCategoryLinkTarget(dept).slug),
  };
}
