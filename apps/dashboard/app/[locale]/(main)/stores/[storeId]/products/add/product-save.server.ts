"use server";

import { createProduct, updateProduct } from "@/actions/products";
import { requireProductStore, requireStoreProduct } from "@/lib/products/product-store.server";
import { productMissingWeight, WEIGHT_REQUIRED } from "@/lib/products/product-weight.lib";
import { storeRequiresProductWeight } from "@workspace/lib/products/weight/server";
import { PRODUCT_ALREADY_CREATED } from "./add-product.lib";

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

/**
 * `productId` is made once per open form. When the answer to the first press is
 * lost, the next press asks for the same id: the database refuses a second
 * product, and the form saves into the one that is there.
 */
export async function createProductFromForm(
  storeId: string,
  data: Parameters<typeof createProduct>[1],
  productId?: string,
): Promise<Awaited<ReturnType<typeof createProduct>> | WeightRequired | { success: false; error: typeof PRODUCT_ALREADY_CREATED }> {
  if (await blockedForWeight(storeId, data, false)) return weightRequired;
  if (!productId) return createProduct(storeId, data);
  const created = await createProduct(storeId, data, { productId });
  if (created.success) return created;
  const isMade = await requireStoreProduct(storeId, productId, { staff: "products.manage" }).then(
    () => true,
    () => false,
  );
  return isMade ? { success: false, error: PRODUCT_ALREADY_CREATED } : created;
}

export async function updateProductFromForm(
  storeId: string,
  productId: string,
  data: Parameters<typeof updateProduct>[2],
): Promise<Awaited<ReturnType<typeof updateProduct>> | WeightRequired> {
  if (await blockedForWeight(storeId, data, true)) return weightRequired;
  return updateProduct(storeId, productId, data);
}
