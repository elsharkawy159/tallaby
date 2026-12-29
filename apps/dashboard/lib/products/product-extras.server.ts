import { and, db, eq, products, sql } from "@workspace/db";
import { isUuid } from "@/lib/auth/access.lib";
import { AccessError } from "@/lib/auth/require-seller.server";
import { requireProductStore, type ProductStoreContext } from "./product-store.server";

/**
 * The store for what the product form saves right after the product itself
 * (cost, files, customer fields, page options). It is part of adding as much
 * as of editing (F-196), so a staff member who may add but not edit is let in
 * only for a product made in the last 30 minutes; any other one is `forbidden`.
 */
export async function requireProductExtras(storeId: unknown, productId: unknown): Promise<ProductStoreContext> {
  const ctx = await requireProductStore(storeId, { staff: "products.write" });
  if (ctx.actor.permissions.includes("products.edit")) return ctx;
  const [justMade] =
    typeof productId === "string" && isUuid(productId)
      ? await db
          .select({ id: products.id })
          .from(products)
          .where(
            and(
              eq(products.id, productId),
              eq(products.sellerId, ctx.seller.sellerId),
              ctx.inStore,
              sql`${products.createdAt} > now() - interval '30 minutes'`,
            ),
          )
          .limit(1)
      : [];
  if (!justMade) throw new AccessError("forbidden");
  return ctx;
}
