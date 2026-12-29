"use server";

import { randomUUID } from "node:crypto";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { and, eq, inArray, sellerProductCategories, sql } from "@workspace/db";
import { canPlaceCategory, categoryParents } from "@workspace/lib/store-sites/category-tree";
import { taxonomyInStore, taxonomyStoreIdForWrite } from "@workspace/lib/stores/scope/server";
import type { TaxonomyResult } from "./categories-brands.dto";
import { TAXONOMY_PAGE_HREF, cleanTaxonomyName } from "./categories-brands.lib";
import { countProductsWithoutCategory, loadSellerTaxonomyList } from "./categories-brands.data";
import { addCategoriesBulkSchema, moveCategorySchema, type CategoryTreeData } from "./category-tree.dto";
import { planPastedCategories } from "./category-paste.lib";
import {
  TaxonomyError,
  changeCategoryTree,
  invalidateTaxonomy,
  loadCategoryNodes,
  positionCase,
  requireTaxonomyStore,
  taxonomyFailure,
  type TaxonomyContext,
} from "./taxonomy-shared.server";

/**
 * Products › Categories as a tree (ROADMAP.md F-125). The store is checked
 * from the explicit `storeId` (`requireTaxonomyStore`), and every category id
 * against that store's own list, read again inside the transaction that
 * changes it (`changeCategoryTree`). A refused change changes nothing.
 */

async function afterChange(ctx: TaxonomyContext) {
  revalidateDashboardPath(TAXONOMY_PAGE_HREF.category, "page");
  await invalidateTaxonomy(ctx);
}

/** The page's tree as it is now: read after a change that moves counts around, or when the page's copy is out of date. */
export async function loadCategoryTree(storeId: string): Promise<TaxonomyResult<CategoryTreeData>> {
  try {
    const ctx = await requireTaxonomyStore(storeId, "products.lookup");
    const [items, noCategoryCount] = await Promise.all([loadSellerTaxonomyList(ctx.scope, "category"), countProductsWithoutCategory(ctx)]);
    return { success: true, data: { items, noCategoryCount } };
  } catch (error) {
    return taxonomyFailure(error, "load tree");
  }
}

/**
 * One drag: the category's place and the order there, together. `orderedIds`
 * must be exactly that place's categories plus the moved one, so a list that
 * changed in another tab is refused ("not found") instead of half applied.
 */
export async function moveCategory(storeId: string, input: unknown): Promise<TaxonomyResult> {
  try {
    const ctx = await requireTaxonomyStore(storeId, "products.edit");
    const parsed = moveCategorySchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "invalidInput" };
    const { id, parentId, orderedIds } = parsed.data;
    const inStore = taxonomyInStore(sellerProductCategories, ctx.scope);

    await changeCategoryTree(ctx, async (tx) => {
      const nodes = await loadCategoryNodes(ctx.scope, tx);
      const self = nodes.find((n) => n.id === id);
      if (!self || (parentId !== null && !nodes.some((n) => n.id === parentId))) throw new TaxonomyError("notFound");
      if (!canPlaceCategory(nodes, id, parentId)) throw new TaxonomyError("invalidParent");
      const parents = categoryParents(nodes);
      const place = new Set(nodes.filter((n) => n.id !== id && parents.get(n.id) === parentId).map((n) => n.id));
      if (orderedIds.length !== place.size + 1 || !orderedIds.every((at) => at === id || place.has(at))) throw new TaxonomyError("notFound");

      if (self.parentId !== parentId) {
        await tx
          .update(sellerProductCategories)
          .set({ parentId, updatedAt: sql`now()` })
          .where(and(eq(sellerProductCategories.id, id), inStore));
      }
      // Positions only compare within one place, so the other levels keep theirs.
      const current = new Map(nodes.map((n) => [n.id, n.position]));
      const changed = orderedIds.map((at, index) => [at, index] as const).filter(([at, index]) => current.get(at) !== index);
      if (changed.length) {
        await tx
          .update(sellerProductCategories)
          .set({ position: positionCase(changed), updatedAt: sql`now()` })
          .where(
            and(
              inStore,
              inArray(
                sellerProductCategories.id,
                changed.map(([at]) => at),
              ),
            ),
          );
      }
    });

    await afterChange(ctx);
    return { success: true };
  } catch (error) {
    return taxonomyFailure(error, "move", { parentGuard: true, uniqueAs: "nameTakenThere" });
  }
}

/**
 * "Add many": a pasted list under one category, or as main categories. Placed
 * by the same plan the page previewed, on the list as it is now; names already
 * there are used. All of it or nothing, at most five inserts (one per level).
 */
export async function addCategoriesBulk(storeId: string, input: unknown): Promise<TaxonomyResult<{ added: number }>> {
  try {
    const ctx = await requireTaxonomyStore(storeId, "products.add");
    const parsed = addCategoriesBulkSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "invalidInput" };
    const parentId = parsed.data.parentId ?? null;
    const owner = { sellerId: ctx.scope.sellerId, storeId: taxonomyStoreIdForWrite(ctx.scope) };

    const added = await changeCategoryTree(ctx, async (tx) => {
      const nodes = await loadCategoryNodes(ctx.scope, tx);
      const lines = parsed.data.rows.map((row) => ({ ...row, name: cleanTaxonomyName(row.name) }));
      const plan = planPastedCategories(lines, nodes, parentId);
      if (plan.error) throw new TaxonomyError(plan.error === "tooManyLines" ? "invalidInput" : plan.error);
      if (plan.rows.some((r) => r.problem === "tooDeep")) throw new TaxonomyError("invalidParent");
      if (plan.rows.some((r) => r.problem)) throw new TaxonomyError("invalidInput");

      // After everything in the list, in the pasted order.
      let position = Math.max(-1, ...nodes.map((n) => n.position));
      const ids = new Map<number, string>();
      const idOf = (ref: string | number | null) => (typeof ref === "number" ? ids.get(ref)! : ref);
      const byLevel: (typeof sellerProductCategories.$inferInsert)[][] = [];
      plan.rows.forEach((row, index) => {
        if (!row.isNew) return;
        const id = randomUUID();
        ids.set(index, id);
        position += 1;
        (byLevel[row.level] ??= []).push({ ...owner, id, parentId: idOf(row.parent), name: row.name, position });
      });
      // A level at a time: a category's parent is there before it.
      for (const values of byLevel) if (values?.length) await tx.insert(sellerProductCategories).values(values);
      return plan.newCount;
    });

    if (added) await afterChange(ctx);
    return { success: true, data: { added } };
  } catch (error) {
    return taxonomyFailure(error, "add many", { parentGuard: true });
  }
}
