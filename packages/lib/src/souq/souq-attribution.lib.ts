/**
 * Orders that came from Tallaby Souq (docs/plans/souq-marketplace.md §7;
 * ROADMAP.md F-118h). Souq's links to a store carry
 * `utm_source=tallaby_souq`, and the store's F-26a first-touch capture copies
 * it onto `orders.metadata.utm.source`. Read-only: it only labels an order
 * ("From Tallaby Souq") and groups it in reports. The value comes from the
 * shopper's browser, so it never drives money, access or stock.
 */

/** The `utm_source` every Souq link to a store carries. */
export const SOUQ_UTM_SOURCE = "tallaby_souq";

/** True when `orders.metadata` says the shopper came from Souq. */
export function isSouqOrderMetadata(metadata: unknown): boolean {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return false;
  const utm = (metadata as { utm?: unknown }).utm;
  if (!utm || typeof utm !== "object" || Array.isArray(utm)) return false;
  const source = (utm as { source?: unknown }).source;
  return typeof source === "string" && source.trim().toLowerCase() === SOUQ_UTM_SOURCE;
}
