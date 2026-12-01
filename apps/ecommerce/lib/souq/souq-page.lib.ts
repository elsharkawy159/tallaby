/**
 * Titles, intros and the index decision for Tallaby Souq's listing pages
 * (docs/plans/souq-marketplace.md §6.1, §6.2; F-118d). Pure: the templated
 * intros carry no AI and name at most three stores or categories.
 */

import { isIndexableSouqQuery, type SouqCategoryNode, type SouqQuery } from "@workspace/lib/souq";
import { souqCategoryName } from "./souq-departments.lib";
import type { SouqLocale } from "./souq-links.lib";

const MAX_NAMED = 3;

/**
 * Wraps a seller-written name in Unicode first-strong isolates (FSI … PDI), so
 * a Latin store name keeps its place inside an Arabic sentence and the reverse.
 */
export const souqIsolate = (text: string): string => `⁨${text}⁩`;

/** "A", "A وB", "A، B وC" / "A", "A and B", "A, B and C". */
function joinNames(names: string[], locale: SouqLocale): string {
  const list = names.map((n) => n.trim()).filter(Boolean).slice(0, MAX_NAMED).map(souqIsolate);
  if (list.length <= 1) return list[0] ?? "";
  const last = list[list.length - 1]!;
  const head = list.slice(0, -1);
  return locale === "ar" ? `${head.join("، ")} و${last}` : `${head.join(", ")} and ${last}`;
}

const enProducts = (count: number) => `${count} ${count === 1 ? "product" : "products"}`;

export function souqCategoryTitle(name: string, count: number, locale: SouqLocale): string {
  return locale === "ar"
    ? `${name} — ${count} منتج من متاجر مصرية | سوق طلبي`
    : `${name} — ${enProducts(count)} from Egyptian stores | Tallaby Souq`;
}

export function souqStoreTitle(storeName: string, locale: SouqLocale): string {
  return locale === "ar" ? `${storeName} على سوق طلبي` : `${storeName} on Tallaby Souq`;
}

/** One sentence: the category, its product count and up to 3 of its top stores. */
export function souqCategoryIntro(
  input: { name: string; count: number; topStores: string[] },
  locale: SouqLocale,
): string {
  const name = souqIsolate(input.name);
  const stores = joinNames(input.topStores, locale);
  if (locale === "ar") {
    return stores
      ? `تسوّق ${input.count} منتج في ${name} من متاجر مثل ${stores}.`
      : `تسوّق ${input.count} منتج في ${name} من متاجر طلبي.`;
  }
  return stores
    ? `Shop ${enProducts(input.count)} in ${name} from stores like ${stores}.`
    : `Shop ${enProducts(input.count)} in ${name} from Tallaby stores.`;
}

/** One sentence: the store, its product count and up to 3 of its categories. */
export function souqStoreIntro(
  input: { storeName: string; count: number; topCategories: string[] },
  locale: SouqLocale,
): string {
  const storeName = souqIsolate(input.storeName);
  const cats = joinNames(input.topCategories, locale);
  if (locale === "ar") {
    return cats
      ? `تسوّق ${input.count} منتج من ${storeName} في أقسام مثل ${cats}.`
      : `تسوّق ${input.count} منتج من ${storeName} على سوق طلبي.`;
  }
  return cats
    ? `Shop ${enProducts(input.count)} from ${storeName} in categories like ${cats}.`
    : `Shop ${enProducts(input.count)} from ${storeName} on Tallaby Souq.`;
}

/** Only the clean URL of a page that isn't thin (F-118g also needs its switch on). */
export function souqShouldIndex(input: { query: SouqQuery; thin: boolean }): boolean {
  return isIndexableSouqQuery(input.query) && !input.thin;
}

export type SouqFacetCategoryChip = { id: string; slug: string; label: string; count: number };

/**
 * A store's categories from its facet counts (direct category ids), most
 * products first, matched to the Souq tree; ids not in the tree are dropped.
 */
export function souqFacetCategoryChips(
  roots: SouqCategoryNode[],
  facetCategories: { id: string; count: number }[],
  locale: SouqLocale,
  limit = 12,
): SouqFacetCategoryChip[] {
  const byId = new Map<string, SouqCategoryNode>();
  const walk = (nodes: SouqCategoryNode[]) => {
    for (const node of nodes) {
      byId.set(node.id, node);
      walk(node.children);
    }
  };
  walk(roots);
  const out: SouqFacetCategoryChip[] = [];
  for (const facet of [...facetCategories].sort((a, b) => b.count - a.count)) {
    const node = byId.get(facet.id);
    if (!node || facet.count <= 0) continue;
    const label = souqCategoryName(node, locale);
    if (!label) continue;
    out.push({ id: node.id, slug: node.slug, label, count: facet.count });
    if (out.length >= limit) break;
  }
  return out;
}
