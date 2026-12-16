import { weightToGrams } from "@workspace/lib/shipping/weight";

/** "Set weight" (ROADMAP.md F-150f). Same limits as `setProductsWeight` in @workspace/lib/products/weight/server. */
export const MAX_SET_WEIGHT_ITEMS = 500;
const MAX_GRAMS = 1_000_000;

export type WeightInputUnit = "kg" | "g";

/** What the seller typed, as whole grams from 1 to 1,000,000; null when empty, zero or too heavy. */
export function weightInputToGrams(value: string, unit: WeightInputUnit): number | null {
  const grams = weightToGrams(value, unit);
  return grams !== null && grams <= MAX_GRAMS ? grams : null;
}
