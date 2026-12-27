"use server";

import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireProductStore } from "@/lib/products/product-store.server";
import { productCostCurrency } from "./product-cost.data";
import { productCostSchema } from "./product-cost.dto";
import { writeProductCost } from "./product-cost.query";

export type ProductCostSaveResult = { success: true } | { success: false; error: "invalidInput" | "notFound" | "readOnly" | "generic" };

/**
 * Saves the product form's "Product cost" (0224, ROADMAP.md F-183b) after createProduct /
 * updateProduct, like saveProductCustomerFields, so actions/products.ts stays untouched. The store
 * must be the session seller's and the product in it, else `notFound`. Nothing to invalidate: no
 * cache holds a cost.
 */
export async function saveProductCost(storeId: string, productId: string, input: unknown): Promise<ProductCostSaveResult> {
  try {
    const { seller, store, inStore } = await requireProductStore(storeId, { staff: "products.manage" });
    const parsed = productCostSchema.safeParse(input);
    if (!parsed.success || typeof productId !== "string") return { success: false, error: "invalidInput" };

    const currency = await productCostCurrency(seller.sellerId, store.id);
    const saved = await writeProductCost({ sellerId: seller.sellerId, productId, inStore }, { cost: parsed.data, currency });
    return saved ? { success: true } : { success: false, error: "notFound" };
  } catch (error) {
    if (isAccessError(error)) {
      const readOnly = error.code === "seller_blocked" || error.code === "store_read_only";
      return { success: false, error: readOnly ? "readOnly" : "notFound" };
    }
    console.error("[product-cost] save failed", error);
    return { success: false, error: "generic" };
  }
}
