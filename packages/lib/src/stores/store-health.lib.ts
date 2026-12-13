/**
 * Store health for Tallaby Mate (ROADMAP.md F-135b, docs/plans/tallaby-mate.md
 * §5.3, owner D4 2026-12-08): the setup steps the seller has done plus a few
 * simple counts, computed in code (no AI). The facts are counts and yes/no
 * only: never an amount, a customer or a product name. Pure; the facts come
 * from `getStoreHealth` (store-health.server.ts).
 */
import {
  STORE_SETUP_OPTIONAL_STEPS,
  STORE_SETUP_STEP_DONE,
  STORE_SETUP_STEP_KEYS,
  storeSetupStepHref,
  type StoreSetupFlags,
  type StoreSetupStepKey,
} from "../sellers/store-setup.lib";

/** More than this many published products is "enough" (owner: "more than 10 products"). */
export const STORE_HEALTH_GOOD_PRODUCT_COUNT = 10;

/** Orders waiting to be confirmed or prepared for longer than this are late. */
export const STORE_HEALTH_ORDER_WAIT_HOURS = 24;

export type StoreHealthFacts = {
  /** The Home setup flags of this store (toStoreSetupFlags). */
  setup: StoreSetupFlags;
  /** `stores.site_status`. */
  siteStatus: "draft" | "published" | "unpublished" | string;
  /** Every store of the seller is offline for billing (`getOrderLock(...).storeOffline`). */
  billingOffline: boolean;
  /** Published products of the store (active, not in Trash). */
  activeProducts: number;
  /** Published products with no photo. */
  activeProductsWithoutPhoto: number;
  /** The store has a phone or WhatsApp number (`stores.contact`). */
  hasContact: boolean;
  /** The account's return policy text is set (`sellers.return_policy`, shown on every store). */
  hasReturnPolicy: boolean;
  /** Orders of the store waiting to be prepared for over 24 h (test orders left out). */
  ordersWaiting: number;
  /** Published, tracked products out of stock or low (a product or one of its variants). */
  lowStockProducts: number;
  /** Unanswered product questions of the store. */
  unansweredQuestions: number;
  /** The store wallet is below zero (account level; never the amount). */
  walletNegative: boolean;
};

export type StoreHealthCheckKey =
  | `setup_${StoreSetupStepKey}`
  | "website_live"
  | "products"
  | "product_photos"
  | "shipping"
  | "contact"
  | "return_policy"
  | "orders_waiting"
  | "stock"
  | "questions"
  | "wallet_negative";

export type StoreHealthStatus = "ok" | "warn" | "fail" | "tip";

export type StoreHealthCheck = {
  key: StoreHealthCheckKey;
  status: StoreHealthStatus;
  /** How many items the check is about, when it is a count. */
  count?: number;
  /** Dashboard path without the locale prefix. */
  href: string;
};

export type StoreHealth = {
  /** passed / total as a percentage, rounded. Tips and optional steps (done or not) don't count. */
  score: number;
  passed: number;
  total: number;
  /** Fails first, then warns, then tips, then ok; stable inside each group. */
  checks: StoreHealthCheck[];
};

const OPTIONAL_KEYS: ReadonlySet<StoreHealthCheckKey> = new Set(
  STORE_SETUP_STEP_KEYS.filter((step) => STORE_SETUP_OPTIONAL_STEPS.has(step)).map((step) => `setup_${step}` as const),
);

const STATUS_ORDER: Record<StoreHealthStatus, number> = { fail: 0, warn: 1, tip: 2, ok: 3 };

function countCheck(key: StoreHealthCheckKey, count: number, href: string): StoreHealthCheck {
  return count > 0 ? { key, status: "warn", count, href } : { key, status: "ok", count: 0, href };
}

export function buildStoreHealth(facts: StoreHealthFacts, storeId: string): StoreHealth {
  const id = encodeURIComponent(storeId);
  const store = `/stores/${id}`;
  const checks: StoreHealthCheck[] = [];

  // The Home setup steps, with the same "done" rules (marked by hand included).
  for (const step of STORE_SETUP_STEP_KEYS) {
    // The delivery step is the "shipping" check below (same flag), so it isn't listed twice.
    if (step === "delivery") continue;
    const done = STORE_SETUP_STEP_DONE[step](facts.setup);
    const missing: StoreHealthStatus = STORE_SETUP_OPTIONAL_STEPS.has(step) ? "tip" : "fail";
    checks.push({ key: `setup_${step}`, status: done ? "ok" : missing, href: storeSetupStepHref(step, storeId) });
  }

  // Website live: published and not offline for billing (docs/seller-top-up-rules.md §4).
  const published = facts.siteStatus === "published";
  checks.push({
    key: "website_live",
    status: published && !facts.billingOffline ? "ok" : "fail",
    href: facts.billingOffline ? "/wallet" : `${store}/website`,
  });

  const products = Math.max(0, facts.activeProducts);
  checks.push({
    key: "products",
    status: products === 0 ? "fail" : products > STORE_HEALTH_GOOD_PRODUCT_COUNT ? "ok" : "warn",
    count: products,
    href: products === 0 ? `${store}/products/add` : `${store}/products`,
  });
  checks.push(countCheck("product_photos", facts.activeProductsWithoutPhoto, `${store}/products`));

  checks.push({ key: "shipping", status: facts.setup.shipping ? "ok" : "fail", href: `${store}/settings/delivery` });
  checks.push({ key: "contact", status: facts.hasContact ? "ok" : "warn", href: `${store}/settings` });
  checks.push({ key: "return_policy", status: facts.hasReturnPolicy ? "ok" : "warn", href: `${store}/settings/policies` });

  // Orders live under their store (F-145d); `/orders` ignored `?channel=`.
  checks.push(countCheck("orders_waiting", facts.ordersWaiting, `${store}/orders`));
  checks.push(countCheck("stock", facts.lowStockProducts, `${store}/products/inventory`));
  // Questions are answered from the Home's "Unanswered questions" card.
  checks.push(countCheck("questions", facts.unansweredQuestions, "/"));

  checks.push({ key: "wallet_negative", status: facts.walletNegative ? "fail" : "ok", href: "/wallet" });

  const sorted = checks
    .map((check, index) => ({ check, index }))
    .sort((a, b) => STATUS_ORDER[a.check.status] - STATUS_ORDER[b.check.status] || a.index - b.index)
    .map(({ check }) => check);

  // Tips and optional steps never count, done or not: a domain doesn't raise the score.
  const counted = checks.filter((check) => check.status !== "tip" && !OPTIONAL_KEYS.has(check.key));
  const passed = counted.filter((check) => check.status === "ok").length;
  const total = counted.length;
  return { score: total === 0 ? 100 : Math.round((passed / total) * 100), passed, total, checks: sorted };
}
