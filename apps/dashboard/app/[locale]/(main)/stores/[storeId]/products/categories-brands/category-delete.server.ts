import { and, eq, inArray, products, sellerProductCategories, sql } from "@workspace/db";
import { canPlaceCategory, categoryParents, categoryWithDescendants } from "@workspace/lib/store-sites/category-tree";
import { taxonomyInStore } from "@workspace/lib/stores/scope/server";
import type { DeleteCategoryChoices } from "./category-tree.dto";
import { TaxonomyError, changeCategoryTree, loadCategoryNodes, positionCase, type TaxonomyContext } from "./taxonomy-shared.server";

/**
 * Deletes one category of the checked store, in one transaction (ROADMAP.md
 * F-125); used by `deleteTaxonomyItem`, not an action itself. Its own products
 * (also those in Trash) go to `productsTo`, or stay with no category. The
 * categories directly inside it go to `childrenTo`: "up" puts them where it
 * was, anything else puts them last in that category, each with everything
 * inside it. No product and no category inside is ever deleted. Throws a
 * `TaxonomyError`, or the database's unique violation when a name is taken
 * where a category lands; nothing is changed then.
 */
export async function deleteCategory(ctx: TaxonomyContext, id: string, { productsTo, childrenTo }: DeleteCategoryChoices): Promise<void> {
  const inStore = taxonomyInStore(sellerProductCategories, ctx.scope);
  await changeCategoryTree(ctx, async (tx) => {
    const nodes = await loadCategoryNodes(ctx.scope, tx);
    const known = new Set(nodes.map((n) => n.id));
    if (!known.has(id)) throw new TaxonomyError("notFound");
    if (productsTo !== null && (productsTo === id || !known.has(productsTo))) throw new TaxonomyError("notFound");

    const parents = categoryParents(nodes);
    const children = nodes.filter((n) => parents.get(n.id) === id);
    if (children.length) {
      const up = childrenTo === "up";
      const target = up ? (parents.get(id) ?? null) : childrenTo;
      if (!up) {
        if (!known.has(childrenTo)) throw new TaxonomyError("notFound");
        const branch = new Set(categoryWithDescendants(id, nodes));
        if (branch.has(childrenTo) || !children.every((c) => canPlaceCategory(nodes, c.id, childrenTo))) throw new TaxonomyError("invalidParent");
      }
      // Names are unique in one place, and a category inside may share this one's: free the name first.
      await tx
        .update(sellerProductCategories)
        .set({ name: id })
        .where(and(eq(sellerProductCategories.id, id), inStore));
      const childIds = children.map((c) => c.id);
      await tx
        .update(sellerProductCategories)
        .set({ parentId: target, updatedAt: sql`now()` })
        .where(and(inArray(sellerProductCategories.id, childIds), inStore));
      // The new order of the place they land in: where this category was, or after what is there.
      const order = nodes.filter((n) => parents.get(n.id) === target).flatMap((n) => (n.id === id ? childIds : [n.id]));
      const entries = (up ? order : [...order, ...childIds]).map((at, index) => [at, index] as const);
      await tx
        .update(sellerProductCategories)
        .set({ position: positionCase(entries) })
        .where(
          and(
            inStore,
            inArray(
              sellerProductCategories.id,
              entries.map(([at]) => at),
            ),
          ),
        );
    }

    if (productsTo !== null) {
      await tx
        .update(products)
        .set({ sellerCategoryId: productsTo })
        .where(and(eq(products.sellerCategoryId, id), eq(products.sellerId, ctx.scope.sellerId), ctx.inStore));
    }
    // Products left in it lose the link (FK ON DELETE SET NULL).
    const deleted = await tx
      .delete(sellerProductCategories)
      .where(and(eq(sellerProductCategories.id, id), inStore))
      .returning({ id: sellerProductCategories.id });
    if (!deleted.length) throw new TaxonomyError("notFound");
  });
}
