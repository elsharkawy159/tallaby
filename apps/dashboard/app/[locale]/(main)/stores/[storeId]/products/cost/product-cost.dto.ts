import { z } from "zod";
import { normalizePrice } from "@/lib/utils/product-pricing.lib";

/** The largest amount `product_costs.cost` holds, numeric(10,2). */
export const PRODUCT_COST_MAX = 99_999_999.99;

/**
 * "Product cost" on the product form (0224, ROADMAP.md F-183b): optional, 0 allowed, kept to the
 * piastre. Saved by saveProductCost, never with the product: shoppers can read `products`.
 */
export const productCostSchema = z
  .preprocess(
    (value) => (typeof value === "number" && value > 0 ? normalizePrice(value) : (value ?? null)),
    z.number().min(0).max(PRODUCT_COST_MAX, "product.costTooHigh").nullable(),
  )
  .default(null);
