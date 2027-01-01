/**
 * The one list of what happens to each automatic email (owner, 2026-11-04;
 * ROADMAP.md F-63; docs/email-inventory.md). Pure, so it can be tested alone.
 * To turn an email back on, change its line to "keep".
 */

export type EmailRule =
  /** An order status email: sends only for a store that turned on the paid status pack of the email app (F-127), 1 cent per order. */
  | "order_app"
  /**
   * The order confirmation: free for every store order, on every plan, until
   * the seller turns it off or removes the email app (owner, 2026-12-03).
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
  // Customer order emails. The confirmation is free and on by default (owner, 2026-12-03).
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
  // The code that confirms Settings › Delete account (Google Play's in-app deletion, 0207): one email per code
  seller_account_deletion_code: "keep",
  // The code that signs an affiliate in to affiliate.tallaby.com (F-199, 0237): one email per code
  affiliate_sign_in_code: "keep",
  // A store owner added this email to a store's staff (F-09c, 0212): one email per staff row
  store_staff_added: "keep",
  // Admin decided about a freelancer's service or its edit (F-182, 0223): one email per decision
  freelancer_service_reviewed: "keep",
  // Jobs and proposals on talent.tallaby.com (F-189d, 0229): one email per event
  talent_proposal_received: "keep",
  talent_proposal_decided: "keep",
  talent_job_invitation: "keep",
  talent_text_reviewed: "keep",
  talent_job_removed: "keep",
  // Quotes, projects and reviews there (F-189f, 0231): one email per event
  talent_quote_accepted: "keep",
  talent_project_step: "keep",
  talent_review_received: "keep",
  // A chat message nobody read for 10 minutes (F-189e, 0230): at most one an hour for each conversation, and the person can turn it off
  talent_message_unread: "keep",
  // Tallaby Partners (F-202a, 0242): one email per notification. The partner turns them off in two groups, merchants and payouts
  partner_merchant_signed_up: "keep",
  partner_first_payment: "keep",
  partner_identity_verified: "keep",
  partner_identity_rejected: "keep",
  partner_payout_paid: "keep",
  partner_payout_rejected: "keep",
  // The code that closes a partner account: one email per code
  partner_close_code: "keep",
  // An admin invites one of our own sales employees (F-202d): one email per press, at most one every ten minutes
  sales_team_invitation: "keep",
  merchant_invite: "keep",
  merchant_invite_reminder: "keep",
  // Tallaby Careers (F-203, 0244): "we got your application", and the code that opens the applicant's own page
  careers_application_received: "keep",
  careers_sign_in_code: "keep",
  // An interview's time, its changes and one reminder, to the applicant and the interviewers (0245)
  careers_interview_scheduled: "keep",
  careers_interview_changed: "keep",
  careers_interview_cancelled: "keep",
  careers_interview_reminder: "keep",
  careers_interview_change_asked: "keep",
  careers_message: "keep",
  // Tallaby Chat for outside websites (F-206f, 0259): 7, 3 and 1 days before a plan ends, once when the chat stops, and once 8 days before its data is deleted
  chat_plan_ends: "keep",
  chat_stopped: "keep",
  chat_data_deleted: "keep",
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
  // The paid cart reminder app (F-158): only stores that added it, each email charged by its own code
  cart_reminder: "manual",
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
export type EmailSkipReason = "paused" | "not_subscribed" | "turned_off" | "muted" | "check_failed";
export type EmailSkipDecision = { action: "skip"; reason: EmailSkipReason };
export type EmailDecision = EmailSendDecision | EmailSkipDecision;

/**
 * A card order still waiting for its payment isn't charged, as with the platform
 * fee: an abandoned payment costs the seller nothing. If it's paid, the order's
 * next email takes the charge.
 */
export function orderNotificationChargeable(orderStatus: string | null | undefined): boolean {
  return Boolean(orderStatus) && orderStatus !== "payment_processing";
}

/**
 * While billing is off everything sends as it did, so a deploy changes nothing.
 * After it, the rules apply. Only "order_app" emails charge: the wallet's
 * per-order claim makes every email after an order's first a no-op.
 *
 * `subscribed`: the store pays for order status emails. `confirmationOff`: the
 * seller turned the confirmation off or removed the app. `muted`: the seller
 * stopped messages to this customer.
 */
export function emailDecision(input: {
  type: AutomaticEmailType;
  storeId: string | null;
  billingLive: boolean;
  subscribed: boolean;
  confirmationOff?: boolean;
  muted?: boolean;
}): EmailDecision {
  const rule = emailRule(input.type);
  if (input.muted && (rule === "store_order" || rule === "order_app")) return { action: "skip", reason: "muted" };
  if (input.confirmationOff && rule === "store_order") return { action: "skip", reason: "turned_off" };
  if (rule === "keep" || rule === "manual" || !input.billingLive) return { action: "send", charge: false };
  if (rule === "paused" || !input.storeId) return { action: "skip", reason: "paused" };
  if (rule === "store_order") return { action: "send", charge: false };
  if (!input.subscribed) return { action: "skip", reason: "not_subscribed" };
  return { action: "send", charge: true };
}
