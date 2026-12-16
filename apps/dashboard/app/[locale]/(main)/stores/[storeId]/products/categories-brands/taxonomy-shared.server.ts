import { applyInvalidation, invalidateStoreProducts } from "@workspace/cache";
import { asc, db, sellerProductCategories, sql } from "@workspace/db";
import { canPlaceCategory } from "@workspace/lib/store-sites/category-tree";
import { taxonomyInStore, type TaxonomyScope } from "@workspace/lib/stores/scope/server";
import type { SQL } from "drizzle-orm";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireProductStore, taxonomyScopeOf } from "@/lib/products/product-store.server";
import type { TaxonomyErrorKey, TaxonomyKind } from "./categories-brands.dto";
import { isCheckViolation, isUniqueViolation } from "./categories-brands.lib";

/**
 * What the category and brand actions share (categories-brands.server.ts,
 * category-tree.server.ts, category-products.server.ts). Not actions: the
 * store is checked here from the id the client sent, never trusted.
 */

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Pick<Tx, "select">;

/** The checked store of a taxonomy action; `inStore` is the matching condition on `products`. */
export type TaxonomyContext = { scope: TaxonomyScope; storeId: string; inStore: SQL };

/** The session seller's own store (`requireProductStore`): a foreign, deleted or forged id is "not found". */
export async function requireTaxonomyStore(storeId: unknown, options: { read?: boolean } = {}): Promise<TaxonomyContext> {
  const ctx = options.read ? await requireProductStore(storeId, { read: true, staff: "products.view" }) : await requireProductStore(storeId, { staff: "products.manage" });
  return { scope: taxonomyScopeOf(ctx), storeId: ctx.store.id, inStore: ctx.inStore };
}

/** Thrown inside a transaction to roll it back and answer with this error. */
export class TaxonomyError extends Error {
  constructor(readonly key: TaxonomyErrorKey) {
    super(key);
  }
}

/**
 * The answer for a failed action. `parentGuard`: the action sets a parent, so
 * a check violation is the 0201 guard (another store, a loop, a sixth level),
 * which stands behind the checks done here. `uniqueAs`: what a taken name means.
 */
export function taxonomyFailure(
  error: unknown,
  label: string,
  { parentGuard = false, uniqueAs = "duplicate" }: { parentGuard?: boolean; uniqueAs?: TaxonomyErrorKey } = {},
): { success: false; error: TaxonomyErrorKey } {
  if (error instanceof TaxonomyError) return { success: false, error: error.key };
  if (isAccessError(error)) {
    const readOnly = error.code === "seller_blocked" || error.code === "store_read_only";
    return { success: false, error: readOnly ? "readOnly" : "notFound" };
  }
  if (isUniqueViolation(error)) return { success: false, error: uniqueAs };
  if (parentGuard && isCheckViolation(error)) return { success: false, error: "invalidParent" };
  console.error(`[categories-brands] ${label} failed`, error);
  return { success: false, error: "generic" };
}

/** Purges the store's storefront entries plus the seller-wide ones (lists are shared until the split). */
export const invalidateTaxonomy = ({ scope, storeId }: TaxonomyContext) =>
  applyInvalidation(invalidateStoreProducts(scope.sellerId, storeId), { from: "dashboard", mode: "action" });

export type CategoryNode = { id: string; parentId: string | null; position: number; name: string; nameAr: string | null };

/** The store's categories, slim, in the order the page reads them (ties by age). */
export function loadCategoryNodes(scope: TaxonomyScope, q: Queryable = db): Promise<CategoryNode[]> {
  return q
    .select({
      id: sellerProductCategories.id,
      parentId: sellerProductCategories.parentId,
      position: sellerProductCategories.position,
      name: sellerProductCategories.name,
      nameAr: sellerProductCategories.nameAr,
    })
    .from(sellerProductCategories)
    .where(taxonomyInStore(sellerProductCategories, scope))
    .orderBy(asc(sellerProductCategories.position), asc(sellerProductCategories.createdAt));
}

/**
 * One change to the store's category tree: a transaction that first takes the
 * lock the 0201 guard takes (per seller), so changes run one after another and
 * each decides on the list as it really is. Throw to change nothing.
 */
export function changeCategoryTree<T>({ scope }: TaxonomyContext, change: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('seller_product_categories:' || ${scope.sellerId}::text, 0))`);
    return change(tx);
  });
}

/**
 * Whether `parentId` may hold `selfId` (or a new item): categories only, a row
 * of the same store's list (`taxonomyInStore`, never the client's word), not
 * the item itself or one inside it, and the branch still fits in five levels.
 * null/undefined: nothing to check. The 0201 trigger checks the same.
 */
export async function checkParent(
  ctx: TaxonomyContext,
  kind: TaxonomyKind,
  parentId: string | null | undefined,
  selfId: string | null = null,
  q: Queryable = db,
): Promise<TaxonomyErrorKey | null> {
  if (parentId == null) return null;
  if (kind !== "category") return "invalidInput";
  return canPlaceCategory(await loadCategoryNodes(ctx.scope, q), selfId, parentId) ? null : "invalidParent";
}

/** `CASE id WHEN … THEN n …`: each id's new position. */
export const positionCase = (entries: readonly (readonly [string, number])[]) =>
  sql<number>`CASE ${sellerProductCategories.id} ${sql.join(
    entries.map(([id, position]) => sql`WHEN ${id}::uuid THEN ${position}::int`),
    sql` `,
  )} END`;
