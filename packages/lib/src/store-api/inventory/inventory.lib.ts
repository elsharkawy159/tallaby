import type { StockLine } from "@workspace/db/inventory";
import { StoreApiError, type StoreApiErrorCode } from "../errors.lib";

/** Planning of a stock change (ROADMAP.md F-17b). Pure: the rows are already locked by the caller. */

export type InventoryProduct = {
  id: string;
  quantity: string | number | null;
  trackStock: boolean;
  preorderEnabled: boolean;
  isBundle: boolean;
};
export type InventoryVariant = { id: string; productId: string | null; stock: number | null };
export type InventoryChange = { productId: string; variantId?: string | null; set?: number; adjust?: number };

export type InventoryTracking = "tracked" | "unlimited" | "preorder" | "bundle";

/** 0179 and 0188 turn `track_stock` off for pre-orders and bundles, so they are told apart first. */
export function inventoryTracking(product: Pick<InventoryProduct, "trackStock" | "preorderEnabled" | "isBundle">, variantUntracked = false): InventoryTracking {
  if (product.isBundle) return "bundle";
  if (product.preorderEnabled) return "preorder";
  return product.trackStock && !variantUntracked ? "tracked" : "unlimited";
}

const UNTRACKED: Record<Exclude<InventoryTracking, "tracked">, [StoreApiErrorCode, string]> = {
  bundle: ["stock_bundle", "is a bundle: change the stock of the products inside it"],
  preorder: ["stock_preorder", "is on pre-order, so its stock isn't counted"],
  unlimited: ["stock_not_tracked", "has unlimited stock, so there is nothing to count"],
};

export type PlannedLine = { productId: string; variantId: string | null; before: number; after: number };

type Problem = { index: number; productId: string; variantId: string | null; code: StoreApiErrorCode; message: string };

/**
 * The stock moves of a whole change, or one error naming every line that can't
 * be done: nothing is saved halfway.
 */
export function planInventory(
  changes: readonly InventoryChange[],
  products: readonly InventoryProduct[],
  variants: readonly InventoryVariant[],
  maxStock: number,
): { lines: PlannedLine[]; add: StockLine[]; take: StockLine[] } {
  const productById = new Map(products.map((p) => [p.id, p]));
  const variantById = new Map(variants.map((v) => [v.id, v]));
  const withVariants = new Set(variants.map((v) => v.productId));
  const problems: Problem[] = [];
  const lines: PlannedLine[] = [];
  const add: StockLine[] = [];
  const take: StockLine[] = [];

  changes.forEach((change, index) => {
    const productId = change.productId.toLowerCase();
    const variantId = change.variantId?.toLowerCase() ?? null;
    const problem = (code: StoreApiErrorCode, message: string) => problems.push({ index, productId, variantId, code, message });

    const product = productById.get(productId);
    if (!product) return void problem("not_found", "is not a product of this store");
    const variant = variantId ? variantById.get(variantId) : undefined;
    if (variantId && variant?.productId !== productId) return void problem("not_found", "has no such variant");

    const tracking = inventoryTracking(product, variant?.stock === null);
    if (tracking !== "tracked") return void problem(...UNTRACKED[tracking]);
    if (!variant && withVariants.has(productId)) return void problem("variant_required", "has variants: say which one");

    const before = variant ? variant.stock! : Math.trunc(Number(product.quantity ?? 0)) || 0;
    const after = change.set ?? before + (change.adjust ?? 0);
    if (after < 0) return void problem("insufficient_stock", `has ${before} left`);
    if (after > maxStock) return void problem("validation_failed", `can't have more than ${maxStock} units`);

    lines.push({ productId, variantId, before, after });
    const move = { kind: variant ? ("variant" as const) : ("product" as const), id: variant?.id ?? productId };
    if (after > before) add.push({ ...move, quantity: after - before });
    if (after < before) take.push({ ...move, quantity: before - after });
  });

  const first = problems[0];
  if (first) {
    throw new StoreApiError(first.code, `Nothing was changed. Line ${first.index + 1} ${first.message}.`, { lines: problems });
  }
  return { lines, add, take };
}
