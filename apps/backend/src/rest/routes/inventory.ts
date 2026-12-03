import { listInventoryInputSchema, listInventoryOutputSchema, updateInventoryInputSchema, updateInventoryOutputSchema, type UpdateInventoryInput } from "@workspace/lib/store-api";
import { listInventory, updateInventory } from "@workspace/lib/store-api/server";
import { dataOf, defineRoute, strictInput } from "../route";

/** Stock (ROADMAP.md F-17a). */

const TAG = "Inventory";
const PRODUCT = "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10";

export const inventoryRoutes = [
  defineRoute({
    method: "GET",
    path: "/inventory",
    operationId: "listInventory",
    tag: TAG,
    summary: "List stock",
    description: "One line per product, or per variant when it has any.",
    scope: "store.read",
    query: strictInput(listInventoryInputSchema),
    response: listInventoryOutputSchema,
    examples: {
      response: {
        data: [
          {
            productId: PRODUCT,
            variantId: null,
            title: "Cotton shirt",
            variantTitle: null,
            sku: "SHIRT-01",
            status: "active",
            tracking: "tracked",
            stock: 24,
            lowStockLevel: 5,
            isLow: false,
          },
        ],
        nextCursor: null,
      },
    },
    run: async (ctx, { raw }) => ({ body: await listInventory(ctx, raw.query) }),
  }),
  defineRoute({
    method: "POST",
    path: "/inventory",
    operationId: "updateInventory",
    tag: TAG,
    summary: "Change stock",
    description: "Sets or adjusts up to 100 items in one step: all of them change, or none. The change is in the seller's stock history.",
    scope: "products.write",
    body: strictInput(updateInventoryInputSchema),
    response: dataOf(updateInventoryOutputSchema),
    examples: {
      request: { lines: [{ productId: PRODUCT, adjust: 10 }], reason: "edit" },
      response: { data: { changed: 1, lines: [{ productId: PRODUCT, variantId: null, before: 24, after: 34 }] } },
    },
    run: async (ctx, { raw }) => {
      const { data, invalidation } = await updateInventory(ctx, raw.body as UpdateInventoryInput);
      return { body: { data }, invalidation };
    },
  }),
];
