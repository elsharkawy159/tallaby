/**
 * How a product was added (`products.added_via`, 0199), shown in Admin ›
 * Products. Set once, on create. Keep in step with `products_added_via_check`.
 */
export const PRODUCT_ADDED_VIA = ["manual", "url", "ai", "file", "shopify", "api", "supplier"] as const;
export type ProductAddedVia = (typeof PRODUCT_ADDED_VIA)[number];

/** The method when it is one we know, else null. */
export function parseProductAddedVia(value: unknown): ProductAddedVia | null {
  return PRODUCT_ADDED_VIA.find((method) => method === value) ?? null;
}
