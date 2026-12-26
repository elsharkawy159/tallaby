/**
 * The store's category groups in tree order (ROADMAP.md F-95, F-125; 0171,
 * 0201): the pure part of `storeCategoryGroups`, after its SQL. A category
 * covers its own products plus those of everything inside it (counts, product
 * ids, Tallaby category ids and the photo roll up), and one whose products all
 * sit further down is still listed. With no parents this returns the
 * SQL rows unchanged, in the same order.
 */
import type { CategoryPageText } from "./category-page-text.lib";
import { categoryParents, categoryWithDescendants, flattenCategoryTree } from "./category-tree.lib";

export type StoreCategoryGroup = {
  /** Catalog filter key: the seller category id, else the Tallaby root's slug (or id). */
  key: string;
  /** The seller's own category (0068); null for a Tallaby root group. */
  sellerCategoryId: string | null;
  /** The Tallaby category the seller category was picked from. */
  sourceCategoryId: string | null;
  name: string | null;
  nameAr: string | null;
  /** The seller category's names in store languages other than Arabic and English (0210, F-144a); absent for a Tallaby root group. */
  translations?: Record<string, string> | null;
  /** The seller category's own description and search texts (0221, F-165); absent for a Tallaby root group. */
  pageText?: CategoryPageText | null;
  /** Its products, plus those of every category inside it. */
  productCount: number;
  /** The Tallaby categories (`products.category_id`) of the products in it (and in its sub-categories). */
  categoryIds: string[];
  /**
   * Its products and those of every category inside it (which come later in
   * the list, so a product → group map built in list order ends on the
   * product's own category).
   */
  productIds: string[];
  /**
   * The latest `updated_at` of its products (and its sub-categories'), as
   * UTC "YYYY-MM-DDTHH:MM:SSZ": the store sitemap's lastmod for its page.
   */
  lastProductUpdatedAt?: string | null;
  /** Storage path in the `categories` bucket: the seller's own category photo. */
  ownImage: string | null;
  /** First image entry (a path or `{ url }`) of the best-rated product in it (or in its sub-categories). */
  productImage: unknown;
  /** Key of the category it sits directly in; null for a main category (and for Tallaby root groups). */
  parentKey: string | null;
  /** The categories directly inside it that are shown here (with products, theirs or further down), in order. */
  childKeys: string[];
};

/** One row of the `storeCategoryGroups` SQL (a group with its own products). */
export type CategoryGroupRow = Omit<StoreCategoryGroup, "parentKey" | "childKeys"> & {
  /** The category the seller category sits in (`spc.parent_id`). */
  parentId: string | null;
  position: number | null;
  /** `created_at` of the seller category, as epoch seconds (order ties). */
  createdAt: number | null;
  /** Rating and `created_at` (epoch seconds) of the product `productImage` came from. */
  bestRating: number | string | null;
  bestCreatedAt: number | null;
};

/** One seller category of the store, with or without products (read only when a row has a parent). */
export type CategoryNodeRow = Pick<CategoryGroupRow, "parentId" | "sourceCategoryId" | "name" | "nameAr" | "translations" | "pageText" | "position" | "createdAt"> & {
  id: string;
  image: string | null;
};

type Item = CategoryGroupRow & { sellerCategoryId: string };

const num = (value: unknown): number | null => {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/** Best photo first: higher rating (nulls last), then the newer product. */
function betterImage(a: Item, b: Item): Item {
  if (b.productImage == null) return a;
  if (a.productImage == null) return b;
  const ra = num(a.bestRating);
  const rb = num(b.bestRating);
  if (ra !== rb) {
    if (ra == null) return b;
    if (rb == null) return a;
    return rb > ra ? b : a;
  }
  return (num(b.bestCreatedAt) ?? 0) > (num(a.bestCreatedAt) ?? 0) ? b : a;
}

function strip(item: CategoryGroupRow, parentKey: string | null, childKeys: string[]): StoreCategoryGroup {
  return {
    key: item.key,
    sellerCategoryId: item.sellerCategoryId,
    sourceCategoryId: item.sourceCategoryId,
    name: item.name,
    nameAr: item.nameAr,
    ...(item.translations && { translations: item.translations }),
    ...(item.pageText && { pageText: item.pageText }),
    productCount: item.productCount,
    categoryIds: item.categoryIds,
    productIds: item.productIds,
    lastProductUpdatedAt: item.lastProductUpdatedAt,
    ownImage: item.ownImage,
    productImage: item.productImage,
    parentKey,
    childKeys,
  };
}

/**
 * Seller categories in tree order (each one, then everything inside it), then
 * the Tallaby root groups in the SQL's order. Rows come ordered as the SQL
 * reads them: seller categories by (position, created_at), roots by size.
 * `nodes`: the store's whole category list, so one whose products all sit
 * further down is listed too, at any level.
 */
export function shapeStoreCategoryGroups(rows: readonly CategoryGroupRow[], nodes: readonly CategoryNodeRow[] = []): StoreCategoryGroup[] {
  const seller = rows.filter((row): row is Item => row.sellerCategoryId != null);
  const roots = rows.filter((row) => row.sellerCategoryId == null);
  if (!seller.some((row) => row.parentId)) return rows.map((row) => strip(row, null, []));

  // The categories above a row that have no products of their own.
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const byId = new Map(seller.map((row) => [row.sellerCategoryId, row]));
  for (const row of seller) {
    for (let id = row.parentId; id && !byId.has(id); ) {
      const node = nodeById.get(id);
      if (!node) break;
      byId.set(id, {
        key: id,
        sellerCategoryId: id,
        sourceCategoryId: node.sourceCategoryId,
        name: node.name,
        nameAr: node.nameAr,
        ...(node.translations && { translations: node.translations }),
        ...(node.pageText && { pageText: node.pageText }),
        productCount: 0,
        categoryIds: [],
        productIds: [],
        ownImage: node.image?.trim() || null,
        productImage: null,
        parentId: node.parentId,
        position: node.position,
        createdAt: node.createdAt,
        bestRating: null,
        bestCreatedAt: null,
      });
      id = node.parentId;
    }
  }

  // (position, created_at), as the SQL orders; a stable sort keeps the SQL's own ties.
  const tree = flattenCategoryTree(
    [...byId.values()]
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || (num(a.createdAt) ?? 0) - (num(b.createdAt) ?? 0))
      .map((item) => ({ id: item.sellerCategoryId, parentId: item.parentId, position: item.position ?? 0 })),
  );
  const parents = categoryParents(tree);

  const out = tree.map(({ id }) => {
    const item = byId.get(id)!;
    const parentKey = parents.get(id) ?? null;
    const coveredIds = categoryWithDescendants(id, tree);
    if (coveredIds.length === 1) return strip(item, parentKey, []);
    const covered = coveredIds.map((at) => byId.get(at)!);
    const productIds = [...new Set(covered.flatMap((c) => c.productIds))];
    // Fixed-width UTC strings: the greatest one is the latest.
    const updated = covered.map((c) => c.lastProductUpdatedAt).filter((t): t is string => Boolean(t));
    return {
      ...strip(
        item,
        parentKey,
        coveredIds.filter((at) => parents.get(at) === id),
      ),
      productCount: productIds.length,
      productIds,
      lastProductUpdatedAt: updated.length ? updated.reduce((a, b) => (b > a ? b : a)) : undefined,
      categoryIds: [...new Set(covered.flatMap((c) => c.categoryIds))],
      productImage: covered.reduce(betterImage).productImage ?? null,
    };
  });
  return [...out, ...roots.map((row) => strip(row, null, []))];
}
