import { z } from "zod";
import { cursorSchema, limitSchema, listOf } from "../common.dto";

/** Stock of one store's products (ROADMAP.md F-17b). */

export const INVENTORY_MAX_LINES = 100;
/** More than any real shelf; keeps a typo from filling the integer column. */
export const INVENTORY_MAX_STOCK = 1_000_000;

export const inventoryTrackingSchema = z
  .enum(["tracked", "unlimited", "preorder", "bundle"])
  .describe(
    "tracked: the stock is counted and can be changed. unlimited: it never runs out. preorder: sold before it arrives, so not counted. bundle: its stock is that of the products inside it.",
  );

export const listInventoryInputSchema = z.object({
  lowStock: z.boolean().default(false).describe("Only counted items at or below their low-stock level, out of stock included."),
  productId: z.guid().optional().describe("Only this product and its variants."),
  search: z.string().trim().min(1).max(100).optional().describe("Part of a product title or SKU."),
  limit: limitSchema,
  cursor: cursorSchema,
});
export type ListInventoryInput = z.input<typeof listInventoryInputSchema>;

export const inventoryLineSchema = z.object({
  productId: z.string().describe("The product."),
  variantId: z.string().nullable().describe("The variant, or null when the product has none. Stock is kept per variant when there are any."),
  title: z.string().describe("Product title."),
  variantTitle: z.string().nullable().describe("Variant title, such as Red / M."),
  sku: z.string().nullable().describe("SKU of the variant, else of the product."),
  status: z.enum(["draft", "pending", "active", "rejected"]).describe("active products are live on the store."),
  tracking: inventoryTrackingSchema,
  stock: z.number().int().nullable().describe("Units left; null when the stock isn't counted."),
  lowStockLevel: z.number().int().describe("At this many units or fewer, the item counts as low."),
  isLow: z.boolean().describe("Counted, and at or below the low-stock level."),
});
export type InventoryLine = z.infer<typeof inventoryLineSchema>;

export const listInventoryOutputSchema = listOf(inventoryLineSchema);

const lineInputSchema = z
  .object({
    productId: z.guid().describe("The product."),
    variantId: z.guid().nullable().optional().describe("The variant. Needed when the product has variants."),
    set: z.number().int().min(0).max(INVENTORY_MAX_STOCK).optional().describe("The new stock, after counting. Send `set` or `adjust`, not both."),
    adjust: z
      .number()
      .int()
      .min(-INVENTORY_MAX_STOCK)
      .max(INVENTORY_MAX_STOCK)
      .optional()
      .describe("Units to add, or to take off when negative. Safer than `set` while orders are coming in."),
  })
  .refine((line) => (line.set === undefined) !== (line.adjust === undefined), { message: "send either `set` or `adjust`" });

export const updateInventoryInputSchema = z.object({
  lines: z
    .array(lineInputSchema)
    .min(1)
    .max(INVENTORY_MAX_LINES)
    .refine((lines) => new Set(lines.map((l) => `${l.productId}:${l.variantId ?? ""}`.toLowerCase())).size === lines.length, "names the same item twice")
    .describe(`What to change, at most ${INVENTORY_MAX_LINES} items. All of them change, or none.`),
  reason: z
    .enum(["edit", "import", "return", "other"])
    .default("edit")
    .describe("Why, for the stock history: edit (a count or a restock), import (another system's numbers), return (items came back) or other."),
});
export type UpdateInventoryInput = z.input<typeof updateInventoryInputSchema>;

export const updateInventoryOutputSchema = z.object({
  changed: z.number().int().describe("Items whose stock is different now."),
  lines: z
    .array(
      z.object({
        productId: z.string().describe("The product."),
        variantId: z.string().nullable().describe("The variant, or null."),
        before: z.number().int().describe("Units before."),
        after: z.number().int().describe("Units now."),
      }),
    )
    .describe("Every item sent, in the same order."),
});
