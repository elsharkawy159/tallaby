/**
 * Store settings › Tallaby Souq (docs/plans/souq-marketplace.md §8, D8; ROADMAP.md
 * F-118f): pure rules shared by the dashboard page and its tests.
 */

/** What the store's row says, read with the same rules as the catalog's `souq_stores` CTE. */
export type SouqStoreFacts = {
  storeStatus: string;
  siteStatus: string;
  currency: string;
  sellerStatus: string;
  activated: boolean;
  /** Admin hid the whole store (`souq_store_exclusions`, 0195). */
  hiddenByAdmin: boolean;
  /** The content filter's store rule hides it: mostly adult products (F-118j). */
  adultHeavy: boolean;
};

/**
 * The one thing the seller sees about their store on Souq, first blocker first.
 * `listed`: the store's active products with a photo and a category show on Souq
 * (unless the seller or Admin hid them one by one).
 */
export type SouqStoreEligibility =
  | "listed"
  | "hidden_by_admin"
  | "adult_content"
  | "store_inactive"
  | "seller_pending"
  | "not_activated"
  | "not_published"
  | "not_egp";

/** Mirrors `souqListedProductsCte`'s store and seller conditions; a change there must change this. */
export function souqStoreEligibility(facts: SouqStoreFacts): SouqStoreEligibility {
  if (facts.hiddenByAdmin) return "hidden_by_admin";
  // Before the fixable blockers: topping up or publishing would not list it.
  if (facts.adultHeavy) return "adult_content";
  if (facts.storeStatus !== "active") return "store_inactive";
  if (facts.sellerStatus !== "approved") return "seller_pending";
  if (!facts.activated) return "not_activated";
  if (facts.siteStatus !== "published") return "not_published";
  if ((facts.currency || "EGP") !== "EGP") return "not_egp";
  return "listed";
}

/** Rows per page of the product list. */
export const SOUQ_SELLER_PAGE_SIZE = 50;
/** Most products one bulk action names by id. */
export const SOUQ_SELLER_MAX_IDS = 200;

/** Why an active product still can't show on Souq (the catalog needs a photo and a platform category). */
export type SouqProductGap = "photo" | "category" | null;

export function souqProductGap(row: { hasImage: boolean; hasCategory: boolean }): SouqProductGap {
  if (!row.hasImage) return "photo";
  if (!row.hasCategory) return "category";
  return null;
}
