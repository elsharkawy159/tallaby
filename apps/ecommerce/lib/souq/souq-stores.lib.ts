/**
 * The Souq stores index (`/stores`, design proposal §8, owner O6, F-118d) and
 * the store page's «على طلبي منذ …». Pure: the routes pass the cached catalog
 * reads in (stores, their showcase, the category tree).
 */

import type { SouqCategoryNode } from "@workspace/lib/souq";
import type { SouqStore, SouqStoreShowcase } from "@workspace/lib/souq/server";
import { souqCategoryName } from "./souq-departments.lib";
import { souqImageSrc, type SouqImageSrc } from "./souq-image.lib";
import type { SouqLocale } from "./souq-links.lib";

/** Store cards per page of `/stores`. */
export const SOUQ_STORES_PAGE_SIZE = 48;

const monthYear: Record<SouqLocale, Intl.DateTimeFormat> = {
  ar: new Intl.DateTimeFormat("ar-EG", { month: "long", year: "numeric", timeZone: "Africa/Cairo", numberingSystem: "latn" }),
  en: new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "Africa/Cairo" }),
};

/** «نوفمبر 2026» / "November 2026" (Cairo time, Western digits as Souq prices), or null when unknown. */
export function souqMonthYear(iso: string | null | undefined, locale: SouqLocale): string | null {
  if (!iso) return null;
  const time = new Date(iso);
  return Number.isNaN(time.getTime()) ? null : monthYear[locale].format(time);
}

export type SouqStoreThumb = { key: string; image: SouqImageSrc };

export type SouqStoreCardData = { store: SouqStore; thumbs: SouqStoreThumb[] };

export type SouqStoresDepartment = { id: string; slug: string; name: string; count: number };

export type SouqStoresIndex = {
  /** Departments that have at least one store, in the tree's order (biggest first). */
  departments: SouqStoresDepartment[];
  /** The `dept` filter's department; null for all stores. */
  active: SouqStoresDepartment | null;
  /** The `dept` slug is not a department with stores (the page is a 404). */
  unknownDept: boolean;
  items: SouqStoreCardData[];
  total: number;
  page: number;
  pageCount: number;
};

/** Up to three usable photos of a store's showcase, as image sources. */
export function souqStoreThumbs(showcase: SouqStoreShowcase | undefined): SouqStoreThumb[] {
  return (showcase?.thumbs ?? []).flatMap((thumb) => {
    const image = souqImageSrc(thumb.imageKey);
    return image ? [{ key: thumb.productId, image }] : [];
  });
}

/** Category id → its department (tree root) id, for the whole tree. */
function rootOf(roots: SouqCategoryNode[]): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (nodes: SouqCategoryNode[], rootId: string) => {
    for (const node of nodes) {
      out.set(node.id, rootId);
      walk(node.children, rootId);
    }
  };
  for (const root of roots) {
    out.set(root.id, root.id);
    walk(root.children, root.id);
  }
  return out;
}

/**
 * One page of `/stores`: every store with a listed product, most products
 * first (`getSouqStores`' order), optionally only those selling in one
 * department (`dept`, a root category slug), SOUQ_STORES_PAGE_SIZE a page.
 */
export function souqStoresIndex(input: {
  stores: SouqStore[];
  showcase: SouqStoreShowcase[];
  tree: SouqCategoryNode[];
  dept: string | null;
  page: number;
  locale: SouqLocale;
}): SouqStoresIndex {
  const showcase = new Map(input.showcase.map((row) => [row.storeId, row]));
  const roots = rootOf(input.tree);
  const storeDepartments = new Map(
    input.stores.map((store) => [
      store.id,
      new Set((showcase.get(store.id)?.categoryIds ?? []).flatMap((id) => roots.get(id) ?? [])),
    ]),
  );
  const departments: SouqStoresDepartment[] = input.tree.flatMap((root) => {
    const count = input.stores.filter((store) => storeDepartments.get(store.id)?.has(root.id)).length;
    const name = souqCategoryName(root, input.locale);
    return count > 0 && name ? [{ id: root.id, slug: root.slug, name, count }] : [];
  });
  const active = input.dept ? (departments.find((d) => d.slug === input.dept) ?? null) : null;
  const unknownDept = input.dept != null && active == null;
  const shown = active ? input.stores.filter((store) => storeDepartments.get(store.id)?.has(active.id)) : input.stores;
  const pageCount = Math.max(1, Math.ceil(shown.length / SOUQ_STORES_PAGE_SIZE));
  const page = Math.max(1, Math.trunc(input.page) || 1);
  const items = shown
    .slice((page - 1) * SOUQ_STORES_PAGE_SIZE, page * SOUQ_STORES_PAGE_SIZE)
    .map((store) => ({ store, thumbs: souqStoreThumbs(showcase.get(store.id)) }));
  return { departments, active, unknownDept, items, total: shown.length, page, pageCount };
}
