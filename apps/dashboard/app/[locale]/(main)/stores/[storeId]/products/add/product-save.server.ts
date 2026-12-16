"use server";

import { createProduct, updateProduct } from "@/actions/products";
import { requireProductStore } from "@/lib/products/product-store.server";
import { productMissingWeight, WEIGHT_REQUIRED } from "@/lib/products/product-weight.lib";
import { storeRequiresProductWeight } from "@workspace/lib/products/weight/server";

/**
 * The product form's save (ROADMAP.md F-150f): createProduct / updateProduct,
 * after one check of its own. While the store has an enabled shipping rule
 * that reads weight, a physical product needs a weight. Only the form asks:
 * file import, links, AI, the API and MCP still save without one, and those
 * products use the store's default weight at checkout.
 *
 * The store is the one the request names, checked against the session
 * (`requireProductStore`); the seller id never comes from the client.
 */

type WeightRequired = { success: false; error: typeof WEIGHT_REQUIRED; field: "dimensions.weight" };

const weightRequired: WeightRequired = { success: false, error: WEIGHT_REQUIRED, field: "dimensions.weight" };

/** True when the store needs weight and this payload has none. Access errors fall through to the save, which reports them. */
async function blockedForWeight(storeId: string, payload: unknown, edit: boolean): Promise<boolean> {
  if (!payload || typeof payload !== "object") return false;
  // An edit that sends no dimensions leaves the saved weight as it is.
  if (edit && !Object.hasOwn(payload, "dimensions")) return false;
  if (!productMissingWeight(payload)) return false;
  let ctx: Awaited<ReturnType<typeof requireProductStore>>;
  try {
    ctx = await requireProductStore(storeId, { staff: "products.manage" });
  } catch {
    return false;
  }
  return storeRequiresProductWeight(ctx.seller.sellerId, ctx.store.id);
}

export async function createProductFromForm(
  storeId: string,
  data: Parameters<typeof createProduct>[1],
): Promise<Awaited<ReturnType<typeof createProduct>> | WeightRequired> {
  if (await blockedForWeight(storeId, data, false)) return weightRequired;
  return createProduct(storeId, data);
}

export async function updateProductFromForm(
  storeId: string,
  productId: string,
  data: Parameters<typeof updateProduct>[2],
): Promise<Awaited<ReturnType<typeof updateProduct>> | WeightRequired> {
  if (await blockedForWeight(storeId, data, true)) return weightRequired;
  return updateProduct(storeId, productId, data);
}
