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
 * `nextHomeStep`, which never picks the "Get the app" card, so they always agree.
 *
 * The guided prompts (setup-prompts.lib.ts) still walk the older, finer step
 * list (`buildSetupTasks`: product, template, brand, shipping), keyed as
 * before, so their saved progress keeps its meaning.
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

/**
 * A home card. "app" (get the Android app, owner 2026-12-12; ROADMAP.md F-141) is home-only: it
 * never counts toward setup, is never the next step, and is not in the shared step lists.
 */
export type HomeStepKey = SetupStepKey | "app";

/** The seller dashboard's Android app on Google Play (a Trusted Web Activity). There is no iOS app. */
export const ANDROID_APP_URL = "https://play.google.com/store/apps/details?id=com.tallaby.dashboard.twa";

export type HomeStep = {
  key: HomeStepKey;
  href: string;
  done: boolean;
  optional: boolean;
  /** Done only because the seller marked it: the card offers to undo it. */
  markedByHand: boolean;
  /** The card offers "Mark as done" (not done, and it has a place to keep the mark). */
  canMark: boolean;
  /** Counts toward setup (the ring, "setup done", the next step). False only for the app card. */
  counts: boolean;
  /** The href leaves the dashboard (the app's Google Play page). */
  external: boolean;
  /** The theme step is done only by the Tallaby Classic preset set at signup: its card says a theme is already set. */
  preset?: boolean;
};

export type HomeStepOptions = {
  /**
   * The device may show "Get the app" (F-141, D5): an Android phone, and the seller has never opened the
   * dashboard in the app nor skipped the card (shouldShowAppStep). The card still waits for the product step.
   */
  showApp?: boolean;
};

/** Whether the device may show the "Get the app" card: Android only (D5), and the app was never opened nor the card skipped. */
export function shouldShowAppStep(input: { android: boolean; closed: boolean }): boolean {
  return input.android && !input.closed;
}

/** An Android phone or tablet, from the request's user agent; no user agent is not Android. */
export function isAndroidUserAgent(userAgent: string | null | undefined): boolean {
  return !!userAgent && /Android/i.test(userAgent);
}

/** Steps that need a store; the product and the wallet show without one. */
const HOME_STORE_STEPS = new Set<HomeStepKey>(["delivery", "theme", "identity", "domain", "seo"]);

export function buildHomeSteps(flags: SetupFlags, storeId: string | null, options: HomeStepOptions = {}): HomeStep[] {
  const steps = buildSetupSteps(flags, storeId);
  // "Get the app" only after the first product (owner, 2026-12-13, D5), right after that step.
  if (!options.showApp || !STORE_SETUP_STEP_DONE.product(flags)) return steps;
  const app: HomeStep = {
    key: "app",
    href: ANDROID_APP_URL,
    done: false,
    optional: false,
    markedByHand: false,
    canMark: false,
    counts: false,
    external: true,
  };
  const at = steps.findIndex((step) => step.key === "product") + 1;
  return [...steps.slice(0, at), app, ...steps.slice(at)];
}

/** The shared setup steps, in order (never the app card). */
function buildSetupSteps(flags: SetupFlags, storeId: string | null): HomeStep[] {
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
        counts: true,
        external: false,
        ...(key === "theme" && done && flags.templatePreset ? { preset: true } : {}),
      };
    });
}

/**
 * The step the "next step" badge and the header point to: the first open required step, in order.
 * Never the app card (F-145a), so the header and the home always agree.
 */
export function nextHomeStep(steps: readonly HomeStep[]): HomeStep | undefined {
  return steps.find((step) => step.counts && !step.optional && !step.done);
}

/** The steps the progress ring counts: the required ones that count toward setup (never the app card). */
export function countedHomeSteps(steps: readonly HomeStep[]): HomeStep[] {
  return steps.filter((step) => step.counts && !step.optional);
}

/** Every required step is done: the store is ready for its first order, and the guide can go away. The app card never counts. */
export function isSetupDone(flags: SetupFlags, storeId: string | null): boolean {
  return buildSetupSteps(flags, storeId).every((step) => step.optional || step.done);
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

// ---------------------------------------------------------------------------
// Prompt steps (setup-prompts.lib.ts). Same keys; the product leads (owner, 2026-11-25).
// ---------------------------------------------------------------------------

export type SetupKey = "template" | "brand" | "product" | "publish" | "shipping";

export type SetupTask = { key: SetupKey; href: string; done: boolean; optional: boolean };

const STORE_STEPS = new Set<SetupKey>(["template", "brand", "shipping"]);

/** Steps that can wait: shown last. */
const OPTIONAL_STEPS = new Set<SetupKey>(["shipping"]);

const STEPS: { key: SetupKey; href: (storeId: string) => string }[] = [
  { key: "product", href: (id) => storeProductsHref(id || null, "/add") },
  { key: "template", href: (id) => `/stores/${id}/website/templates` },
  { key: "brand", href: (id) => `/stores/${id}/website/design` },
  { key: "shipping", href: (id) => `/stores/${id}/shipping` },
];

export function buildSetupTasks(flags: SetupFlags, storeId: string | null): SetupTask[] {
  return STEPS.filter((step) => storeId || !STORE_STEPS.has(step.key)).map((step) => ({
    key: step.key,
    href: step.href(storeId ?? ""),
    done: flags[step.key],
    optional: OPTIONAL_STEPS.has(step.key),
  }));
}
