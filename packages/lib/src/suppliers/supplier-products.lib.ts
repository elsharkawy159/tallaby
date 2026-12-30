import { z } from "zod";
import type { SupplierProduct } from "./supplier.types";

/** How a supplier's products become a store's products (F-99). Pure. Amounts are integer piastres. */

/** Suppliers say only "available" or not, so an available product counts as 100, topped up below 50. */
export const SUPPLIER_STOCK = 100;
export const SUPPLIER_STOCK_LOW = 50;

/** A product holds up to three options (`product_variants.option1..3`). */
const MAX_OPTIONS = 3;
const POUND = 100;

export const supplierMarginSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("none") }),
  z.object({ kind: z.literal("amount"), piastres: z.number().int().min(0).max(100_000_000) }),
  z.object({ kind: z.literal("percent"), percent: z.number().min(0).max(1000) }),
]);
/** What the seller adds on top of the supplier's lowest price. */
export type SupplierMargin = z.infer<typeof supplierMarginSchema>;

/**
 * A supplier lists every colour and size as its own product. Those with one
 * name and the same option names are one product with options; anything that
 * can't be told apart by its options stays on its own.
 */
export function groupSupplierProducts(products: SupplierProduct[]): SupplierProduct[][] {
  const groups = new Map<string, SupplierProduct[]>();
  for (const product of products) {
    const names = product.options.map((option) => option.name);
    const joinable = names.length > 0 && names.length <= MAX_OPTIONS && new Set(names).size === names.length;
    const key = JSON.stringify(joinable ? [product.name.trim(), names] : [product.id]);
    groups.set(key, [...(groups.get(key) ?? []), product]);
  }
  return [...groups.values()].flatMap((group) => {
    const values = group.map((product) => JSON.stringify(product.options.map((option) => option.value)));
    return new Set(values).size === values.length ? [group] : group.map((product) => [product]);
  });
}

/** The store's price: the supplier's lowest price plus the margin, up to a whole pound. */
export function supplierSalePrice(minPricePiastres: number, margin: SupplierMargin): number {
  const price =
    margin.kind === "amount"
      ? minPricePiastres + margin.piastres
      : margin.kind === "percent"
        ? Math.round((minPricePiastres * (100 + margin.percent)) / 100)
        : minPricePiastres;
  return Math.ceil(price / POUND) * POUND;
}

/** What the seller really pays: the supplier's price less the profit already inside it. */
export function supplierCost(product: Pick<SupplierProduct, "minPricePiastres" | "builtInProfitPiastres">): number {
  return Math.max(0, product.minPricePiastres - product.builtInProfitPiastres);
}

/** The stock to write, or null to leave it alone. */
export function stockTarget(available: boolean, current: number): number | null {
  if (!available) return current === 0 ? null : 0;
  return current < SUPPLIER_STOCK_LOW ? SUPPLIER_STOCK : null;
}
