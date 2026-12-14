/**
 * The home "get your store ready" setup (PLAN.md §6.6, P3-04; ROADMAP.md F-86,
 * F-145a), computed from data, never stored. One ordered path (owner,
 * 2026-12-13): first product, delivery prices, theme, brand & style, wallet,
 * then the optional domain and SEO. Only the required ones count toward
 * "setup done"; the optional ones show an "optional" label and never block
 * anything. No step is locked: every step can be opened at any time, done
 * ones too. Store steps belong to the store selected in the sidebar; the
 * wallet is the seller's.
 *
 * Until the required steps are done and the seller has no real order yet, the
 * home shows the setup cards first (`showSetupOnlyHome`). Before the first real
 * order the home shows no empty metric blocks (`showFirstOrderHome`, F-145a).
 *
 * The header's "Next step" and the home's "Next step" badge both come from
 * `nextHomeStep`, so they always agree.
 */

import { daysUntilOffline, type OrderLock } from "@workspace/lib/billing/order-grace";
import {
  STORE_SETUP_OPTIONAL_STEPS,
  STORE_SETUP_STEP_DONE,
  STORE_SETUP_STEP_KEYS,
  setupMarkScope,
  storeSetupStepDoneFromData,
  storeSetupStepHref,
  type StoreSetupFlags,
  type StoreSetupStepKey,
} from "@workspace/lib/sellers";
import { FIRST_PRODUCT_PATH, storeProductsHref } from "@/lib/products/product-routes.lib";

export { FIRST_PRODUCT_PATH };

/**
 * The setup flags of the selected store. Shared with the setup reminder emails
 * (F-94): the type and the step predicates live in @workspace/lib/sellers
 * (store-setup.lib.ts), the SQL in store-setup.server.ts.
 */
export type SetupFlags = StoreSetupFlags;

// ---------------------------------------------------------------------------
// Home steps (the setup-only home and the checklist card).
// ---------------------------------------------------------------------------

/** A setup step shared with the reminder emails, mark-done and the header (@workspace/lib/sellers). */
export type SetupStepKey = StoreSetupStepKey;

/** A home card: one of the shared setup steps. */
export type HomeStepKey = SetupStepKey;

export type HomeStep = {
  key: HomeStepKey;
  href: string;
  done: boolean;
  optional: boolean;
  /** Done only because the seller marked it: the card offers to undo it. */
  markedByHand: boolean;
  /** The card offers "Mark as done" (not done, and it has a place to keep the mark). */
  canMark: boolean;
  /** The theme step is done only by the Tallaby Classic preset set at signup: its card says a theme is already set. */
  preset?: boolean;
};

/** Steps that need a store; the product and the wallet show without one. */
const HOME_STORE_STEPS = new Set<HomeStepKey>(["delivery", "theme", "identity", "domain", "seo"]);

/** The shared setup steps, in order. */
export function buildHomeSteps(flags: SetupFlags, storeId: string | null): HomeStep[] {
  return STORE_SETUP_STEP_KEYS.filter((key) => storeId || !HOME_STORE_STEPS.has(key))
    // A seller whose wallet is above 0 doesn't see the wallet step (owner, 2026-11-28); it counts as done.
    .filter((key) => !(key === "wallet" && flags.walletFunded))
    .map((key) => {
      const done = STORE_SETUP_STEP_DONE[key](flags);
      return {
        key,
        // The product link keeps its no-store fallback (storeProductsHref). The first one opens on AI (owner, 2026-12-04); without AI that is the form.
        href: key === "product" ? storeProductsHref(storeId, done ? "/add" : FIRST_PRODUCT_PATH) : storeSetupStepHref(key, storeId ?? ""),
        done,
        optional: STORE_SETUP_OPTIONAL_STEPS.has(key),
        markedByHand: done && !storeSetupStepDoneFromData(key, flags),
        canMark: !done && setupMarkScope(key, storeId) !== null,
        ...(key === "theme" && done && flags.templatePreset ? { preset: true } : {}),
      };
    });
}

/**
 * The step the "next step" badge and the header point to: the first open required step, in order,
 * so the header and the home always agree.
 */
export function nextHomeStep(steps: readonly HomeStep[]): HomeStep | undefined {
  return steps.find((step) => !step.optional && !step.done);
}

/** The steps the progress ring counts: the required ones. */
export function countedHomeSteps(steps: readonly HomeStep[]): HomeStep[] {
  return steps.filter((step) => !step.optional);
}

/** Every required step is done: the store is ready for its first order, and the guide can go away. */
export function isSetupDone(flags: SetupFlags, storeId: string | null): boolean {
  return buildHomeSteps(flags, storeId).every((step) => step.optional || step.done);
}

/**
 * The home leads with the setup cards: setup isn't done and the seller has no
 * real order yet (test orders don't count). A seller with orders always keeps
 * the metrics, even with a step missing.
 */
export function showSetupOnlyHome(input: { flags: SetupFlags; storeId: string | null; hasRealOrders: boolean }): boolean {
  return !input.hasRealOrders && !isSetupDone(input.flags, input.storeId);
}

/**
 * No real order yet (test orders don't count): the home shows no empty metric blocks, only one
 * "your numbers show here after your first order" card (F-145a, D4, owner 2026-12-13; F-86 first meant this).
 */
export function showFirstOrderHome(input: { hasRealOrders: boolean }): boolean {
  return !input.hasRealOrders;
}

/**
 * The wallet card's deadline (F-145a, D3): the days left before every store goes offline, counted like
 * the home's top-up notice (daysUntilOffline). Null when no countdown applies: activated, before the USD
 * switch, a top-up in review, or already offline. 1 or less reads "Top up today".
 */
export function walletStepDaysLeft(lock: OrderLock, at: Date = new Date()): number | null {
  if (lock.activated || !lock.grace || lock.pendingReview || lock.storeOffline) return null;
  return daysUntilOffline(lock.grace, at);
}
