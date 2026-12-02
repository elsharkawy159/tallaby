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

/**
 * Arabic "and" before a name: «و» joins an Arabic word («ونور»), but before a
 * Latin name it gets a space, or it reads as part of the name («وSOVIA» looks
 * like «SOVIAg» in Kufi; P9). Looks at the name without its isolate marks.
 */
export function souqArabicAnd(name: string): string {
  const bare = name.replace(/[⁦-⁩]/g, "");
  return /^\p{Script=Arabic}/u.test(bare) ? `و${name}` : `و ${name}`;
}

export type SouqBidiSegment = { text: string; isolate: boolean };

/**
 * A templated sentence split at its isolates, for rendering: each isolated
 * name becomes its own `<bdi>` (components/souq/souq-bidi-text.tsx), which
 * every browser honours even where the invisible FSI/PDI marks are ignored or
 * drawn (P9: «SOVIAg Hossam.voltix»). The marks themselves are dropped; an
 * unclosed isolate runs to the end. Plain text stays one segment.
 */
export function souqBidiSegments(text: string): SouqBidiSegment[] {
  const out: SouqBidiSegment[] = [];
  let rest = text;
  while (rest) {
    const open = rest.indexOf("⁨");
    if (open === -1) {
      out.push({ text: rest, isolate: false });
      break;
    }
    if (open > 0) out.push({ text: rest.slice(0, open), isolate: false });
    const close = rest.indexOf("⁩", open + 1);
    const inner = rest.slice(open + 1, close === -1 ? undefined : close);
    if (inner) out.push({ text: inner, isolate: true });
    rest = close === -1 ? "" : rest.slice(close + 1);
  }
  return out;
}

/** "A", "A وB", "A، B وC" / "A", "A and B", "A, B and C". */
function joinNames(names: string[], locale: SouqLocale): string {
  const list = names.map((n) => n.trim()).filter(Boolean).slice(0, MAX_NAMED).map(souqIsolate);
  if (list.length <= 1) return list[0] ?? "";
  const last = list[list.length - 1]!;
  const head = list.slice(0, -1);
  return locale === "ar" ? `${head.join("، ")} ${souqArabicAnd(last)}` : `${head.join(", ")} and ${last}`;
}

const enProducts = (count: number) => `${count} ${count === 1 ? "product" : "products"}`;

/**
 * A count for a title or description that doesn't change every day: 573 →
 * "570+", 14236 → "14000+". Under 10, null (the copy leaves the count out).
 */
export function souqRoundedCount(count: number): string | null {
  if (!Number.isFinite(count) || count < 10) return null;
  const step = count < 1000 ? 10 : count < 10000 ? 100 : 1000;
  return `${Math.floor(count / step) * step}+`;
}

/** "<title> - صفحة 2 | سوق طلبي": page 2 and later have their own canonical, so their own title. */
export function souqPagedTitle(title: string, page: number, locale: SouqLocale): string {
  if (!(page > 1)) return title;
  const suffix = locale === "ar" ? ` - صفحة ${page}` : ` - page ${page}`;
  const bar = title.lastIndexOf(" | ");
  return bar === -1 ? `${title}${suffix}` : `${title.slice(0, bar)}${suffix}${title.slice(bar)}`;
}

/**
 * «{name} في مصر: أسعار وعروض من 570+ منتج | سوق طلبي», the way shoppers in
 * Egypt search (audit M1). The count is rounded, and left out under 10.
 */
export function souqCategoryTitle(name: string, count: number, locale: SouqLocale, page = 1): string {
  const n = souqRoundedCount(count);
  const title =
    locale === "ar"
      ? `${name} في مصر: أسعار وعروض${n ? ` من ${n} منتج` : ""} | سوق طلبي`
      : `${name} in Egypt: prices and deals${n ? ` on ${n} products` : ""} | Tallaby Souq`;
  return souqPagedTitle(title, page, locale);
}

export function souqStoreTitle(storeName: string, locale: SouqLocale, page = 1): string {
  const title = locale === "ar" ? `${storeName}: منتجات وأسعار | سوق طلبي` : `${storeName}: products and prices | Tallaby Souq`;
  return souqPagedTitle(title, page, locale);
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

export type SouqFacetCategoryChip = {
  id: string;
  slug: string;
  label: string;
  count: number;
  /** The category's photo (its own, else its first-added product's), for the store page's circles. */
  image: SouqCategoryNode["image"];
};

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
    out.push({ id: node.id, slug: node.slug, label, count: facet.count, image: node.image });
    if (out.length >= limit) break;
  }
  return out;
}
