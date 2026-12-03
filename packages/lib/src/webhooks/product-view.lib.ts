/**
 * A product as the public API sends it (ROADMAP.md F-17a): REST answers and
 * webhook payloads share this, so they can't drift. It is `agentGetProduct`'s
 * answer with money as decimal strings plus the store's currency, and ISO 8601
 * UTC dates. Pure.
 */
import { isoOrNull, money, moneyOrNull } from "../store-api/format.lib";
import type { AgentProductRow, agentGetProduct } from "../products/agent-products.server";

type AgentProduct = Awaited<ReturnType<typeof agentGetProduct>>;


export function toApiProduct(product: AgentProduct, currency: string) {
  return {
    id: product.id,
    status: product.status,
    inTrash: product.inTrash,
    sku: product.sku,
    slug: product.slug,
    url: product.url,
    currency,
    price: money(product.price),
    compareAtPrice: moneyOrNull(product.compareAtPrice),
    discountEndsAt: isoOrNull(product.discountEndsAt),
    quantity: product.quantity,
    trackStock: product.trackStock,
    isBundle: product.isBundle,
    bundleItems: product.bundleItems,
    bundleAvailable: product.bundleAvailable,
    images: product.images,
    category: product.category,
    storeCategory: product.storeCategory
      ? { id: product.storeCategory.id, name: product.storeCategory.name, nameAr: product.storeCategory.nameAr, parentId: product.storeCategory.parentId }
      : null,
    condition: product.condition,
    freeDelivery: product.freeDelivery,
    maxOrderQuantity: product.maxOrderQuantity,
    weightGrams: product.weightGrams,
    copy: product.copy,
    variants: product.variants.map((variant) => ({
      ...variant,
      price: money(variant.price),
      compareAtPrice: moneyOrNull(variant.compareAtPrice),
    })),
    createdAt: isoOrNull(product.createdAt),
    updatedAt: isoOrNull(product.updatedAt),
  };
}

export type ApiProduct = ReturnType<typeof toApiProduct>;

/** A row of the product list. */
export function toApiProductRow(row: AgentProductRow, currency: string) {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    inTrash: row.inTrash,
    currency,
    price: money(row.price),
    compareAtPrice: moneyOrNull(row.compareAtPrice),
    quantity: row.stock,
    trackStock: row.trackStock,
    variants: row.variants,
    sku: row.sku,
    image: row.image,
    storeCategoryId: row.storeCategoryId,
    updatedAt: isoOrNull(row.updatedAt),
  };
}
