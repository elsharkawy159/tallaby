import type { SouqAdminProductState, SouqAdminWriteError } from "@workspace/lib/souq/admin/server";
import type { SouqStoreEligibility } from "@workspace/lib/souq";

/** Admin › Tallaby Souq (F-118h): labels for the product and store controls. Admin is English-only. */

export const SOUQ_STORE_LABELS: Record<SouqStoreEligibility, string> = {
  listed: "Eligible: its products show on Tallaby Souq",
  hidden_by_admin: "Hidden by Tallaby",
  adult_content: "Not eligible: the content filter found mostly adult products",
  store_inactive: "Not eligible: the store is not active",
  seller_pending: "Not eligible: the seller is not approved",
  not_activated: "Not eligible: the seller has not topped up or subscribed yet",
  not_published: "Not eligible: the website is not published",
  not_egp: "Not eligible: the store does not sell in EGP",
};

const PRODUCT_BLOCKERS: Record<NonNullable<SouqAdminProductState["blocker"]>, string> = {
  no_store: "Not eligible: the product has no store",
  trashed: "Not eligible: the product is in Trash",
  not_active: "Not eligible: the product is not active",
  adult: "Not allowed: the content filter flags it as adult (+18)",
  restricted: "Not allowed: the content filter flags it (alcohol, pork or lingerie)",
  photo: "Not eligible: the product has no photo",
  category: "Not eligible: the product has no Tallaby category",
};

export type SouqStateTone = "listed" | "hidden" | "muted";

/** The one line Admin sees about a product on Souq, first reason first. */
export function souqProductStateLabel(state: SouqAdminProductState): { label: string; tone: SouqStateTone } {
  if (state.hiddenBy === "admin") return { label: "Hidden by Tallaby", tone: "hidden" };
  if (state.hiddenBy === "seller") return { label: "Hidden by the seller", tone: "muted" };
  if (state.blocker) return { label: PRODUCT_BLOCKERS[state.blocker], tone: "muted" };
  if (state.store && state.store !== "listed") {
    return { label: state.store === "hidden_by_admin" ? "Store hidden by Tallaby" : SOUQ_STORE_LABELS[state.store], tone: "muted" };
  }
  return { label: "Listed on Tallaby Souq", tone: "listed" };
}

export const SOUQ_ADMIN_ERRORS: Record<SouqAdminWriteError | "rate_limited" | "generic", string> = {
  not_admin: "Only verified admins can make this change.",
  invalid: "Check the values. The reason can be up to 500 characters.",
  not_found: "Product or store not found.",
  unavailable: "Tallaby Souq controls need migration 0195, which is not applied on this database.",
  rate_limited: "Too many changes in a short time. Try again in a few minutes.",
  generic: "Something went wrong. Try again.",
};
