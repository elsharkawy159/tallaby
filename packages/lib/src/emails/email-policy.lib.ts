/**
 * The one list of what happens to each automatic email (owner, 2026-11-04;
 * ROADMAP.md F-63; docs/email-inventory.md). Pure, so it can be tested alone.
 * To turn an email back on, change its line to "keep".
 */

export type EmailRule =
  /** Sends only for a store subscribed to the Order notifications app; 1 cent per order. */
  | "order_app"
  /**
   * Sends for every store order, on every plan (owner, 2026-11-08); charged only
   * to a store subscribed to Order notifications, as before.
   * An order with no store doesn't send.
   */
  | "store_order"
  /** Always sends. */
  | "keep"
  /** Not automatic: a seller chose to send it. Always sends. */
  | "manual"
  /** Skipped, with no delivery claim. */
  | "paused";

export const EMAIL_RULES = {
  // Customer order emails. The confirmation is in every plan (owner, 2026-11-08).
  order_confirmation: "store_order",
  order_shipped: "order_app",
  order_delivered: "order_app",
  order_cancelled: "order_app",
  refund_issued: "order_app",
  // "Your store is ready on Tallaby"
  seller_store_created: "keep",
  // "Request a theme" outcome: ready or declined (F-77)
  theme_request_ready: "keep",
  theme_request_declined: "keep",
  // Tallaby Pay (F-100g): a withdrawal paid or rejected, an identity not verified
  tallaby_pay_payout_paid: "keep",
  tallaby_pay_payout_rejected: "keep",
  tallaby_pay_kyc_rejected: "keep",
  // The buyer's download links after an online payment (F-108c): the purchase itself, never charged
  digital_delivery: "keep",
  // Store setup reminders, 24 hours and 7 days after signup (F-94; own claim table, 0170)
  seller_setup_reminder_day1: "keep",
  seller_setup_reminder_day7: "keep",
  // F-104's first-week email: no longer sent (F-113 replaced it), kept so old delivery rows keep a rule
  seller_first_week: "keep",
  // F-113 and F-126: the trial ends within 24 hours, the store is offline, still offline 2 days later (each once per
  // seller, only without a top-up), and weekly store insights (activated sellers)
  seller_store_offline_soon: "keep",
  seller_store_offline: "keep",
  seller_store_offline_reminder: "keep",
  seller_weekly_insights: "keep",
  // Campaigns a seller sends, and their test sends
  store_campaign: "manual",
  store_campaign_test: "manual",
  // Other sellers' mail
  seller_new_order: "paused",
  seller_order_cancelled: "paused",
  seller_low_stock: "paused",
  seller_wallet_top_up: "paused",
  fee_trial_reminder_t7: "paused",
  fee_trial_reminder_t1: "paused",
  // Other customers' mail
  welcome: "paused",
  abandoned_cart: "paused",
  back_in_stock: "paused",
  store_winback: "paused",
} as const satisfies Record<string, EmailRule>;

export type AutomaticEmailType = keyof typeof EMAIL_RULES;

/** A type missing from the list doesn't send. */
export const emailRule = (type: AutomaticEmailType): EmailRule => EMAIL_RULES[type] ?? "paused";

export type EmailSendDecision = { action: "send"; charge: boolean };
export type EmailSkipDecision = { action: "skip"; reason: "paused" | "not_subscribed" | "check_failed" };
export type EmailDecision = EmailSendDecision | EmailSkipDecision;

/**
 * Before the USD switch everything sends as it did, so a deploy changes nothing.
 * After it, the rules apply. Only "order_app" emails can charge: the wallet's
 * per-order claim makes every email after an order's first a no-op.
 */
/**
 * A card order still waiting for its payment isn't charged, as with the platform
 * fee: an abandoned payment costs the seller nothing. If it's paid, the order's
 * next email takes the charge.
 */
export function orderNotificationChargeable(orderStatus: string | null | undefined): boolean {
  return Boolean(orderStatus) && orderStatus !== "payment_processing";
}

export function emailDecision(input: {
  type: AutomaticEmailType;
  storeId: string | null;
  usdLive: boolean;
  subscribed: boolean;
}): EmailDecision {
  const rule = emailRule(input.type);
  if (rule === "keep" || rule === "manual" || !input.usdLive) return { action: "send", charge: false };
  if (rule === "paused" || !input.storeId) return { action: "skip", reason: "paused" };
  // Free for an unsubscribed store; a subscribed one still pays its order cent here, as before.
  if (rule === "store_order") return { action: "send", charge: input.subscribed };
  if (!input.subscribed) return { action: "skip", reason: "not_subscribed" };
  return { action: "send", charge: true };
}
