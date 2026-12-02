"use server";

import { getLocale } from "next-intl/server";
import { and, db, eq, products, wishlistItems, wishlists } from "@workspace/db";
import { getProducts } from "@/lib/products/product-list.server";
import type { ProductLocale } from "@/lib/product-translations";
import { toProductSummaries } from "@/lib/store-site/catalog.server";
import type { CodeProduct } from "@/lib/store-site/code-product.lib";
import { getCartScope } from "@/lib/storefront.server";
import { getUser } from "./auth";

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
  const { products: found, withVariants } = toProductSummaries(result.data ?? []);
  const product = found[0];
  return product ? { href: product.href, needsChoice: withVariants.has(product.id), inStock: product.inStock === true } : null;
}

/**
 * What the signed-in shopper has in their wishlist from THIS store, for the
 * hearts of code sections. A wishlist holds every store's products, and a
 * seller's CSS can see a heart's state (`aria-pressed`), so another store's
 * products are never in the answer. Read-only; empty for a guest.
 */
export async function getCodeWishlist(): Promise<{ id: string; productId: string }[]> {
  const [scope, user] = await Promise.all([getCartScope(), getUser()]);
  if (!scope || !user) return [];
  return db
    .select({ id: wishlistItems.id, productId: wishlistItems.productId })
    .from(wishlistItems)
    .innerJoin(wishlists, eq(wishlists.id, wishlistItems.wishlistId))
    .innerJoin(products, eq(products.id, wishlistItems.productId))
    .where(and(eq(wishlists.userId, user.user.id), eq(wishlists.isDefault, true), eq(products.sellerId, scope.sellerId), eq(products.storeId, scope.storeId)))
    .limit(500);
}
