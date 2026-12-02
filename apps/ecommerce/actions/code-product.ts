"use server";

import { getLocale } from "next-intl/server";
import { getProducts } from "@/lib/products/product-list.server";
import type { ProductLocale } from "@/lib/product-translations";
import { toProductSummaries } from "@/lib/store-site/catalog.server";
import type { CodeProduct } from "@/lib/store-site/code-product.lib";
import { getCartScope } from "@/lib/storefront.server";

const PRODUCT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A code section's button names only a product id (F-119b): whether its card
 * could add it, by the same rule and read as the store's product cards. The
 * store is the request host's, never the client's (rule 5): another store's
 * product, a hidden one or a made-up id is null. `addToCart` checks it all again.
 */
export async function getCodeProduct(productId: string): Promise<CodeProduct | null> {
  if (typeof productId !== "string" || !PRODUCT_ID.test(productId)) return null;
  const scope = await getCartScope();
  if (!scope) return null;
  const result = await getProducts({
    sellerId: scope.sellerId,
    storeId: scope.storeId,
    locale: (await getLocale()) as ProductLocale,
    productIds: [productId.toLowerCase()],
    limit: 1,
  });
  if (!result.success) throw new Error("code product read failed");
  const { products, withVariants } = toProductSummaries(result.data ?? []);
  const product = products[0];
  return product ? { href: product.href, needsChoice: withVariants.has(product.id), inStock: product.inStock === true } : null;
}
