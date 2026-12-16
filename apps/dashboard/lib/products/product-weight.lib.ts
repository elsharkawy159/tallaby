import { weightToGrams } from "@workspace/lib/shipping/weight";

/**
 * Product weight in the dashboard product form (ROADMAP.md F-150f). Pure, so
 * the form and the save action read weight the same way.
 */

/** The error the save returns while the store needs weight and the product has none. */
export const WEIGHT_REQUIRED = "weight_required";
/** Highest variant weight, as `product_variants.weight_grams` allows (0214). */
export const MAX_VARIANT_WEIGHT_GRAMS = 1_000_000;

/**
 * The `weight_grams` column of one variant from what the client sent: `{}`
 * when it sent no `weightGrams` (the column is left as it is), else whole
 * grams from 1 to 1,000,000, or null (no weight of its own).
 */
export function variantWeightColumn(variant: unknown): { weightGrams?: number | null } {
  if (!variant || typeof variant !== "object" || !Object.hasOwn(variant, "weightGrams")) return {};
  const raw = (variant as { weightGrams?: unknown }).weightGrams;
  const value = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(value)) return { weightGrams: null };
  const grams = Math.round(value);
  return { weightGrams: grams >= 1 && grams <= MAX_VARIANT_WEIGHT_GRAMS ? grams : null };
}

/** True for a physical product with no positive weight of its own (a digital one never needs one). */
export function productMissingWeight(input: { categoryKind?: unknown; productType?: unknown; dimensions?: unknown }): boolean {
  if (input.categoryKind === "digital" || input.productType === "digital") return false;
  const dimensions = input.dimensions && typeof input.dimensions === "object" ? (input.dimensions as { weight?: unknown; weightUnit?: unknown }) : {};
  return weightToGrams(dimensions.weight, dimensions.weightUnit) === null;
}
