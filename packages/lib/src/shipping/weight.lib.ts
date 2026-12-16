/**
 * Product weight → integer grams (ROADMAP.md F-150). Pure and client-safe.
 * Weight lives in `products.dimensions` (`weight`, `weightUnit`); a missing
 * unit means kg, and an unknown unit is read as kg (as before).
 */

const GRAMS_PER_UNIT: Record<string, number> = {
  kg: 1000,
  kgs: 1000,
  kilogram: 1000,
  kilograms: 1000,
  g: 1,
  gram: 1,
  grams: 1,
  lb: 453.592,
  lbs: 453.592,
  pound: 453.592,
  pounds: 453.592,
  oz: 28.3495,
  ounce: 28.3495,
  ounces: 28.3495,
};

/** Grams for one item, rounded half-up; null when the weight is missing, ≤ 0 or not a number. */
export function weightToGrams(weight: unknown, unit: unknown): number | null {
  if (weight === null || weight === undefined) return null;
  if (typeof weight !== "number" && typeof weight !== "string") return null;
  if (typeof weight === "string" && weight.trim() === "") return null;
  const value = Number(weight);
  if (!Number.isFinite(value) || value <= 0) return null;
  const key = typeof unit === "string" ? unit.trim().toLowerCase() : "kg";
  const factor = GRAMS_PER_UNIT[key] ?? GRAMS_PER_UNIT.kg!;
  // A positive weight never reads as weightless.
  return Math.max(1, Math.floor(value * factor + 0.5));
}
