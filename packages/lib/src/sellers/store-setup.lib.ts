/**
 * "Is this store set up?" — the dashboard home's setup steps (ROADMAP.md F-86).
 * One ordered path (F-145a, owner 2026-12-13): first product, delivery prices,
 * theme, brand & style, wallet, then the optional domain and SEO. Only the
 * required ones (product, delivery, theme, identity, wallet) count toward
 * "set up"; the optional ones never block anything. Payments are not a step,
 * and publishing hasn't been one since 2026-11-07. The dashboard home
 * (`setup-checklist.lib.ts`) and the setup reminder emails (F-94) both decide
 * with these predicates; the flags come from `storeSetupFlagColumns`
 * (store-setup.server.ts). Pure.
 */

export type StoreSetupFlags = {
  /** A template install not undone, or the site was ever published. */
  template: boolean;
  /**
   * The only live install is the Tallaby Classic preset written at signup (`template_installs.installed_by`
   * NULL, CLAUDE.md rule 12): it doesn't complete the theme step, the seller still has to pick a theme.
   */
  templatePreset?: boolean;
  /** A logo, or the design system saved after the latest template install. */
  brand: boolean;
  /** An active product in the store. */
  product: boolean;
  /** `site_status = 'published'`. Not a step. */
  publish: boolean;
  /**
   * Delivery is set (the "delivery" step, F-145a): a delivery zone, saved shipping settings, a chosen
   * delivery way (`settings.shippingMode`) or a connected shipping company. The setup prompts read it too.
   */
  shipping: boolean;
  /** The store exists: checkout offers cash on delivery by default, so payments need no save (owner, 2026-11-17). Not a step. */
  payments: boolean;
  /** An active custom domain of the store (`seller_custom_domains.status = 'active'`). */
  domain: boolean;
  /** The store saved its own SEO title or description on Website › SEO. */
  seo: boolean;
  /** The seller has a paid top-up (account level; same rule as `hasTopUp` in billing/order-lock.server.ts). */
  wallet: boolean;
  /** The store wallet's balance is above 0 (account level): the wallet step counts as done and the home hides it (owner, 2026-11-28). */
  walletFunded?: boolean;
  /** Steps the seller marked done by hand on the home (`sellers.seller_metrics.setupMarkedDone`, owner 2026-11-28). */
  marked?: readonly StoreSetupStepKey[];
};

export type StoreSetupStepKey = "product" | "delivery" | "theme" | "identity" | "domain" | "seo" | "wallet";

/** The steps in the order the home shows them: the required path first, then the optional ones (F-145a). */
export const STORE_SETUP_STEP_KEYS: readonly StoreSetupStepKey[] = ["product", "delivery", "theme", "identity", "wallet", "domain", "seo"];

export type StoreSetupOptionalStepKey = "domain" | "seo";
export type StoreSetupRequiredStepKey = Exclude<StoreSetupStepKey, StoreSetupOptionalStepKey>;

/** Steps shown with an "optional" label: they never count toward "set up" and never block anything. */
export const STORE_SETUP_OPTIONAL_STEPS: ReadonlySet<StoreSetupStepKey> = new Set<StoreSetupOptionalStepKey>(["domain", "seo"]);

/** The steps that decide "set up", in the home's order (the setup reminder emails list these). */
export const STORE_SETUP_REQUIRED_STEP_KEYS: readonly StoreSetupRequiredStepKey[] = ["product", "delivery", "theme", "identity", "wallet"];

/** What the data says, before the seller's own "Mark as done". */
const STEP_DONE_FROM_DATA: Record<StoreSetupStepKey, (flags: StoreSetupFlags) => boolean> = {
  product: (f) => f.product,
  delivery: (f) => f.shipping,
  // The Tallaby Classic preset written at signup is not a choice: a seller who hasn't picked a theme yet
  // still has this step open (owner, 2026-12-23). Picking one (any install with an installer) or publishing completes it.
  theme: (f) => f.template && !f.templatePreset,
  identity: (f) => f.brand,
  domain: (f) => f.domain,
  seo: (f) => f.seo,
  wallet: (f) => f.wallet || Boolean(f.walletFunded),
};

/** Done by its data alone; a step marked by hand but not done this way can be unmarked. */
export function storeSetupStepDoneFromData(key: StoreSetupStepKey, flags: StoreSetupFlags): boolean {
  return STEP_DONE_FROM_DATA[key](flags);
}

/** A step is done by its data or because the seller marked it done (owner, 2026-11-28). */
export const STORE_SETUP_STEP_DONE = Object.fromEntries(
  STORE_SETUP_STEP_KEYS.map((key) => [key, (f: StoreSetupFlags) => STEP_DONE_FROM_DATA[key](f) || Boolean(f.marked?.includes(key))]),
) as Record<StoreSetupStepKey, (flags: StoreSetupFlags) => boolean>;

/**
 * Where a step's hand mark is kept in `sellers.seller_metrics.setupMarkedDone`:
 * the wallet under "account" (it is the seller's), the other steps under the
 * store's id. Null: the step can't be marked (a store step with no store).
 */
export const SETUP_MARK_ACCOUNT_KEY = "account";
export function setupMarkScope(key: StoreSetupStepKey, storeId: string | null): string | null {
  return key === "wallet" ? SETUP_MARK_ACCOUNT_KEY : storeId;
}

/** The marked steps of one scope from the saved JSON; anything unknown is dropped. */
export function parseSetupMarks(value: unknown): StoreSetupStepKey[] {
  if (!Array.isArray(value)) return [];
  return STORE_SETUP_STEP_KEYS.filter((key) => value.includes(key));
}

/** The required steps that aren't done; an optional step is never "missing". */
export function missingStoreSetupSteps(flags: StoreSetupFlags): StoreSetupStepKey[] {
  return STORE_SETUP_REQUIRED_STEP_KEYS.filter((key) => !STORE_SETUP_STEP_DONE[key](flags));
}

export function isStoreSetupDone(flags: StoreSetupFlags): boolean {
  return missingStoreSetupSteps(flags).length === 0;
}

/** The dashboard page of a step for one store (a path, same pages as the home cards). */
export function storeSetupStepHref(key: StoreSetupStepKey, storeId: string): string {
  const id = encodeURIComponent(storeId);
  switch (key) {
    case "product":
      return `/stores/${id}/products/add`;
    case "delivery":
      return `/stores/${id}/settings/delivery`;
    case "theme":
      return `/stores/${id}/website/templates`;
    case "identity":
      return `/stores/${id}/website/design`;
    case "domain":
      return `/stores/${id}/settings/domain`;
    case "seo":
      return `/stores/${id}/settings/seo`;
    case "wallet":
      // Account level: the seller's wallet, not a store page.
      return "/wallet";
  }
}
