/**
 * The cart as the store shipping rules read it (ROADMAP.md F-150, spec §5.5):
 * category chain, brand, weight and digital flag per line. Server-only; never
 * cached (rule 8). Only products of the given store are read, so a line of
 * another store (or an unknown id) is dropped and never matches a rule.
 */
import { and, db, eq, inArray, productVariants, products, sql } from "@workspace/db";
import { loadCategoryChains } from "../store-sites/category-tree.server";
import type { RuleCartLine } from "./rules.lib";
import { weightToGrams } from "./weight.lib";

type Queryable = Parameters<Parameters<typeof db.transaction>[0]>[0] | typeof db;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RuleCartItem = { productId: string; variantId: string | null; quantity: number; unitPrice: number };

/** The variant id a cart line stored in its `variant` snapshot, or null. */
export function cartLineVariantId(variant: unknown): string | null {
  const id = (variant as { id?: unknown } | null)?.id;
  return typeof id === "string" && UUID_RE.test(id) ? id : null;
}

export async function loadRuleCartLines(
  storeId: string,
  items: RuleCartItem[],
  q: Queryable = db,
): Promise<RuleCartLine[]> {
  if (!UUID_RE.test(storeId)) return [];
  const productIds = [...new Set(items.map((i) => i.productId).filter((id) => UUID_RE.test(id)))];
  if (productIds.length === 0) return [];
  const variantIds = [
    ...new Set(items.map((i) => i.variantId).filter((id): id is string => id !== null && UUID_RE.test(id))),
  ];

  // One query: the store's products, each with the cart's variants of it.
  const rows = await q
    .select({
      id: products.id,
      productType: products.productType,
      dimensions: products.dimensions,
      sellerCategoryId: products.sellerCategoryId,
      sellerBrandId: products.sellerBrandId,
      variantId: productVariants.id,
      variantWeightGrams: productVariants.weightGrams,
    })
    .from(products)
    .leftJoin(
      productVariants,
      variantIds.length > 0
        ? and(eq(productVariants.productId, products.id), inArray(productVariants.id, variantIds))
        : sql`false`,
    )
    .where(and(inArray(products.id, productIds), eq(products.storeId, storeId)));

  const productById = new Map<string, (typeof rows)[number]>();
  const variantWeight = new Map<string, number | null>();
  for (const row of rows) {
    if (!productById.has(row.id)) productById.set(row.id, row);
    if (row.variantId) variantWeight.set(`${row.id}:${row.variantId}`, row.variantWeightGrams);
  }

  const categoryIds = [...productById.values()]
    .map((p) => p.sellerCategoryId)
    .filter((id): id is string => id !== null);
  const chains = await loadCategoryChains(categoryIds, q);

  const lines: RuleCartLine[] = [];
  for (const item of items) {
    const product = productById.get(item.productId);
    if (!product) continue;
    const dims = (product.dimensions ?? null) as { weight?: unknown; weightUnit?: unknown } | null;
    const variantGrams = item.variantId ? variantWeight.get(`${product.id}:${item.variantId}`) : undefined;
    lines.push({
      productId: product.id,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      categoryChain: product.sellerCategoryId ? (chains.get(product.sellerCategoryId) ?? []) : [],
      brandId: product.sellerBrandId,
      weightGrams: variantGrams ?? weightToGrams(dims?.weight, dims?.weightUnit),
      digital: product.productType === "digital",
    });
  }
  return lines;
}
