/**
 * Admin overrides on seller accounts and stores (PLAN.md P9-01, P9-02).
 * Pure: input schemas, limits and money parsing. The server functions that
 * apply them (with the admin check and the audit row) are in `./server`.
 *
 * Every input carries a required `reason`, which goes to admin_audit_log.
 */
import { z } from "zod";
import {
  ADMIN_MESSAGE_BODY_MAX,
  ADMIN_MESSAGE_TITLE_MAX,
  isDashboardPath,
} from "../notifications/notifications.lib";
import { FEE_PLANS, type FeePlanId } from "../orders/platform-fee.lib";
import type { PlanId } from "../plans";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Roles allowed to make audited admin changes (users.role). */
export const ADMIN_WRITE_ROLES = ["admin", "super_admin"] as const;

export function isAdminWriteRole(role: string | null | undefined): role is string {
  return (ADMIN_WRITE_ROLES as readonly string[]).includes(role ?? "");
}

export const ADMIN_AUDIT_ACTIONS = [
  "set_plan",
  "set_store_limit",
  "set_fee_plan",
  "extend_trial",
  "grant_trial",
  "revoke_trial",
  "set_commission_exempt",
  "set_negative_limit",
  "unpublish_store",
  "suspend_store",
  "unsuspend_store",
  "wallet_adjustment",
  "approve_top_up",
  "reject_top_up",
  // Phase 9B (docs/admin-saas.md)
  "deactivate_coupon",
  "reactivate_coupon",
  "disconnect_integration",
  "clear_integration_error",
  "remove_domain",
  "assign_domain",
  "unpublish_cms_item",
  "set_ad_status",
  "update_template",
  "set_default_template",
  // tallaby.com blog (0073)
  "create_blog_post",
  "update_blog_post",
  "delete_blog_post",
  // Public seller roadmap (0115)
  "create_feature_request",
  "update_feature_request",
  "set_feature_request_status",
  "hide_feature_request",
  "unhide_feature_request",
  // Affiliate program (0117, F-37)
  "referral_payout_paid",
  "referral_payout_rejected",
  "referral_commissions_reversed",
  "referral_relocked",
  // Tallaby Partners (0242, F-202a; the action check is a pattern, no migration)
  "referral_commission_reversed",
  "partner_identity_verified",
  "partner_identity_rejected",
  "partner_suspended",
  "partner_reopened",
  "partner_terms_changed",
  // Admin website builder (store sites)
  "open_store_editor",
  "publish_store_site",
  "unpublish_store_site",
  "restore_store_revision",
  "discard_store_draft",
  "change_store_page",
  "apply_store_template",
  // Store page › Website settings (store details, brand, social, SEO)
  "update_store_details",
  "update_store_design",
  "update_store_social",
  "update_store_seo",
  // Admin website builder (templates and library sections)
  "create_template",
  "publish_template_version",
  "restore_template_version",
  "delete_template",
  "create_library_section",
  "update_library_section",
  "publish_library_section",
  "hide_library_section",
  "delete_library_section",
  // A message to one seller (seller bell + push, 0131, F-06f)
  "send_seller_notification",
  // Admin › Billing: margin, fixed rate and tax switch (0136, F-56)
  "update_billing_settings",
  // Admin › App requests (0143, F-62)
  "enable_app_request",
  "decline_app_request",
  // Admin › store page › Integrations: Tallaby Chat's pilot list (0256, F-206b; the action check is a pattern, no migration)
  "set_store_chat_pilot",
  // Admin › Tallaby Chat: accounts of chat.tallaby.com (0259, F-206f; the action check is a pattern, no migration)
  "close_chat_account",
  "end_chat_plan",
  "set_outside_chat",
  // Admin › Theme requests (0156, F-77)
  "update_theme_request",
  // Admin › Theme reviews (0240, F-122f; the action check is a pattern, no migration)
  "publish_theme_review",
  "hide_theme_review",
  // Admin › Store › Products: an admin builds a store for its seller (owner request 2026-11-12)
  "create_store_product",
  "set_store_product_status",
  "trash_store_products",
  "restore_store_products",
  // Admin › store page: a store's new tallaby.com subdomain (owner request 2026-11-12; the action check is a pattern, no migration)
  "change_store_subdomain",
  // Tallaby Pay withdrawals and KYC (0175, F-100e; the action check is a pattern, no migration)
  "tallaby_pay_payout_paid",
  "tallaby_pay_payout_rejected",
  "tallaby_pay_payout_reversed",
  "tallaby_pay_kyc_verified",
  "tallaby_pay_kyc_rejected",
  // ID checks with photos (0268, F-217); the partner_identity_* and tallaby_pay_kyc_* ones are from before it
  "identity_check_verified",
  "identity_check_rejected",
  "identity_photos_opened",
  // Tallaby Pay refund before delivery (F-100d)
  "tallaby_pay_sale_refunded",
  // Admin › Tallaby Pay (F-100g): wallets, a paid-twice refund and the settings
  "tallaby_pay_wallet_frozen",
  "tallaby_pay_wallet_unfrozen",
  "tallaby_pay_wallet_adjusted",
  "tallaby_pay_duplicate_refunded",
  "tallaby_pay_refund_declined",
  "tallaby_pay_settings_updated",
  // Admin › WhatsApp (0180, F-109; the action check is a pattern, no migration)
  "update_whatsapp_settings",
  "retry_whatsapp_messages",
  "retry_job",
  "set_job_outbox",
  "set_ai_model",
  "submit_whatsapp_templates",
  // Admin › WhatsApp › Cart reminders (F-158)
  "set_cart_reminders",
  // Admin › Tallaby Souq (0195, F-118h; the action check is a pattern, no migration)
  "souq_hide_product",
  "souq_unhide_product",
  "souq_hide_store",
  "souq_unhide_store",
  // Admin › Orders, Carts, Products, Categories, Brands, Coupons and Affiliates (F-156; the action check is a pattern, no migration)
  "set_seller_status",
  // Admin › Fulfillment (F-156)
  "activate_fulfillment_service",
  "set_fulfillment_service_status",
  "create_fulfillment_plan",
  "update_fulfillment_plan",
  "set_fulfillment_review",
  "save_fulfillment_agreement",
  "set_order_status",
  "set_order_payment_status",
  "update_order_pricing",
  "delete_order",
  "mark_cart_reminded",
  "update_product",
  "approve_products",
  "set_product_direct_checkout",
  "set_review_status",
  "create_category",
  "update_category",
  "delete_category",
  "create_brand",
  "update_brand",
  "set_brand_status",
  "create_coupon",
  "update_coupon",
  "delete_coupon",
  "set_affiliate_status",
  // Admin › Freelancers (0223, F-182; the action check is a pattern, no migration)
  "approve_freelancer_service",
  "reject_freelancer_service",
  "take_down_freelancer_service",
  "pause_freelancer",
  "unpause_freelancer",
  "hide_freelancer_work",
  "unhide_freelancer_work",
  "hide_freelancer_rating",
  "unhide_freelancer_rating",
  "keep_freelancer_rating",
  "resolve_freelancer_report",
  // Categories and settings of Tallaby Talent (0227, F-189b; the action check is a pattern, no migration)
  "create_talent_category",
  "update_talent_category",
  "update_talent_settings",
  // Jobs, proposals and refused texts of Tallaby Talent (0229, F-189d)
  "allow_talent_text",
  "refuse_talent_text",
  "lift_talent_pause",
  "remove_talent_job",
  // Reported conversations of Tallaby Talent (0230, F-189e). Opening one is a row of its own
  "open_talent_chat",
  "resolve_talent_chat_report",
  "stop_talent_chat",
  // The sales team (0247, F-202d; the action check is a pattern, no migration). Never somebody's pay in these rows, and a typed reason only for a corrected last day, a moved merchant or a decided credit
  "sales_member_created",
  "sales_member_updated",
  "sales_member_status_set",
  "sales_member_returned",
  "sales_member_last_day_set",
  "sales_member_invited_again",
  "sales_member_invitation_asked",
  "sales_member_invitation_sent",
  "sales_member_invitation_unknown",
  "sales_member_invitation_failed",
  "sales_plan_saved",
  "sales_pay_changed",
  "sales_template_saved",
  "sales_template_pay_changed",
  "sales_access_granted",
  "sales_access_revoked",
  "sales_merchant_moved",
  "sales_case_refused",
  // A bonus credit approved, rejected or reopened, and when a first payment counts (0249). The threshold is no pay
  "sales_credit_decided",
  "sales_settings_saved",
  // Leads imported from a file and exported (0258). The file's name, counts and filters, never a lead or what was searched for
  "sales_leads_import_started",
  "sales_leads_imported",
  "sales_leads_exported",
] as const;

export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number];

export const ADMIN_REASON_MIN = 3;
export const ADMIN_REASON_MAX = 500;
/** Audit reason sent when the admin UI does not ask for one (owner, 2026-10-24: no reason prompts). */
export const ADMIN_DEFAULT_REASON = "Admin edit";

/** The typed reason when it is long enough, else ADMIN_DEFAULT_REASON. */
export function reasonOrDefault(reason?: string | null): string {
  const trimmed = (reason ?? "").trim();
  return trimmed.length >= ADMIN_REASON_MIN ? trimmed.slice(0, ADMIN_REASON_MAX) : ADMIN_DEFAULT_REASON;
}

const AUDIT_TEXT_MAX = 500;
const AUDIT_JSON_MAX = 2000;

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text);

function auditValue(value: unknown): unknown {
  if (typeof value === "string") return clip(value, AUDIT_TEXT_MAX);
  if (value && typeof value === "object") {
    const json = JSON.stringify(value);
    return json.length > AUDIT_JSON_MAX ? clip(json, AUDIT_JSON_MAX) : value;
  }
  return value ?? null;
}

/**
 * The audit `before` and `after` of a change: only the listed fields whose value differs, long ones cut.
 * Null when nothing changed, so the caller writes no audit row. Compare two reads of the same row.
 */
export function changedFields<T extends object>(
  before: T,
  after: { [K in keyof T]?: unknown },
  keys: readonly (keyof T & string)[],
): { before: Record<string, unknown>; after: Record<string, unknown> } | null {
  const changed = keys.filter((key) => JSON.stringify(before[key] ?? null) !== JSON.stringify(after[key] ?? null));
  if (changed.length === 0) return null;
  return {
    before: Object.fromEntries(changed.map((key) => [key, auditValue(before[key])])),
    after: Object.fromEntries(changed.map((key) => [key, auditValue(after[key])])),
  };
}

/** Highest per-seller store-limit exception (D27). */
export const MAX_STORES_OVERRIDE_LIMIT = 100;
/** A trial can be extended to at most this many days from now. */
export const MAX_TRIAL_EXTENSION_DAYS = 365;
/** Largest single admin wallet adjustment and negative limit: EGP 100,000. */
export const ADMIN_MONEY_MAX_PIASTRES = 10_000_000;

const DECIMAL_RE = /^(-)?(\d{1,8})(?:\.(\d{1,2}))?$/;

/** Exact decimal string → integer piastres ("-12.5" → -1250). Null if malformed. No floating point. */
export function decimalToPiastres(value: string): number | null {
  const match = DECIMAL_RE.exec(value.trim());
  if (!match) return null;
  const [, sign, whole, fraction = ""] = match;
  const piastres = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return sign && piastres !== 0 ? -piastres : piastres;
}

/** Integer piastres → 2-dp decimal string for numeric(10,2) columns (-1250 → "-12.50"). */
export function piastresToDecimal(piastres: number): string {
  const sign = piastres < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(piastres));
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

const uuid = z.string().regex(UUID_RE, "Invalid id");
const reason = z
  .string()
  .trim()
  .min(ADMIN_REASON_MIN, `Reason must be at least ${ADMIN_REASON_MIN} characters`)
  .max(ADMIN_REASON_MAX, `Reason must be at most ${ADMIN_REASON_MAX} characters`);

/**
 * Plans an admin may set: Free (end a plan) or Pro (a free grant). Basic is
 * bought from the wallet only (`startPaidPlan`): a Basic set here would be
 * never charged and never end.
 */
const ADMIN_PLAN_IDS = ["free", "pro"] as const satisfies readonly PlanId[];
const FEE_PLAN_IDS = Object.keys(FEE_PLANS) as [FeePlanId, ...FeePlanId[]];

/** A non-negative EGP amount up to ADMIN_MONEY_MAX_PIASTRES, normalised to 2 dp. */
const nonNegativeMoney = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const piastres = decimalToPiastres(value);
    if (piastres === null || piastres < 0 || piastres > ADMIN_MONEY_MAX_PIASTRES) {
      ctx.addIssue({ code: "custom", message: "Enter an amount between 0 and 100,000" });
      return z.NEVER;
    }
    return piastresToDecimal(piastres);
  });

const base = { sellerId: uuid, reason };

/** P9-02 seller-account overrides. One audited action per call. */
export const sellerOverrideSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("set_plan"),
    ...base,
    plan: z.enum(ADMIN_PLAN_IDS),
    /** Pro only: when the free Pro ends; null or missing = open-ended (ROADMAP.md F-55f). */
    planExpiresAt: z.iso.datetime({ offset: true }).nullable().optional(),
  }),
  z.strictObject({
    action: z.literal("set_store_limit"),
    ...base,
    /** null = back to the plan limit. */
    maxStoresOverride: z.number().int().min(0).max(MAX_STORES_OVERRIDE_LIMIT).nullable(),
  }),
  z.strictObject({ action: z.literal("set_fee_plan"), ...base, feePlan: z.enum(FEE_PLAN_IDS) }),
  z.strictObject({ action: z.literal("extend_trial"), ...base, endsAt: z.iso.datetime({ offset: true }) }),
  z.strictObject({ action: z.literal("grant_trial"), ...base }),
  z.strictObject({ action: z.literal("revoke_trial"), ...base }),
  z.strictObject({ action: z.literal("set_commission_exempt"), ...base, exempt: z.boolean() }),
  z.strictObject({
    action: z.literal("set_negative_limit"),
    ...base,
    /** How far below zero optional purchases may go (D21); null = default (0). */
    negativeLimit: nonNegativeMoney.nullable(),
  }),
]);

export type SellerOverrideInput = z.input<typeof sellerOverrideSchema>;
export type SellerOverride = z.output<typeof sellerOverrideSchema>;

/** P9-01 single-store actions. */
export const adminStoreActionSchema = z.strictObject({
  action: z.enum(["unpublish_store", "suspend_store", "unsuspend_store"]),
  sellerId: uuid,
  storeId: uuid,
  reason,
});

export type AdminStoreActionInput = z.input<typeof adminStoreActionSchema>;

/**
 * Admin › store page: move a store to a new `{subdomain}.tallaby.com`. Only
 * the shape is checked here; the subdomain rules (format, reserved names,
 * taken) are the seller's own (`updateStoreSubdomain`). The seller comes
 * from the store row, never from the caller.
 */
export const adminStoreSubdomainSchema = z.strictObject({
  storeId: uuid,
  subdomain: z.string().max(64),
  reason,
});

export type AdminStoreSubdomainInput = z.input<typeof adminStoreSubdomainSchema>;

/**
 * P9-01 store-wallet `adjustment`. `amount` is signed ("-50", "120.50").
 * `idempotencyKey` is generated once per adjustment form and becomes the
 * ledger reference `admin:<key>`, so a double submit posts once.
 */
export const walletAdjustmentSchema = z.strictObject({
  sellerId: uuid,
  storeId: uuid.nullable().optional(),
  /** The wallet currency the admin was shown. Wallets are EGP only since 0217; a stale form that sends USD is refused before this (`adjustStoreWalletByAdmin`). */
  currency: z.enum(["EGP"]).optional(),
  amount: z
    .string()
    .trim()
    .transform((value, ctx) => {
      const piastres = decimalToPiastres(value);
      if (piastres === null || piastres === 0 || Math.abs(piastres) > ADMIN_MONEY_MAX_PIASTRES) {
        ctx.addIssue({ code: "custom", message: "Enter a non-zero amount up to 100,000 (use - for a debit)" });
        return z.NEVER;
      }
      return piastresToDecimal(piastres);
    }),
  reason,
  idempotencyKey: uuid,
});

export type WalletAdjustmentInput = z.input<typeof walletAdjustmentSchema>;

/**
 * A message from the Tallaby team to one seller (0131, F-06f): it lands in the
 * seller dashboard bell and is pushed to the seller's devices. `link` is an
 * optional path inside the seller dashboard. `idempotencyKey` is generated
 * once per dialog, so a double submit sends one message.
 */
export const sellerMessageSchema = z.strictObject({
  sellerId: uuid,
  title: z.string().trim().min(1, "Add a title").max(ADMIN_MESSAGE_TITLE_MAX),
  body: z.string().trim().min(1, "Write the message").max(ADMIN_MESSAGE_BODY_MAX),
  link: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((value) => value || null)
    .refine((value) => value === null || isDashboardPath(value), "The link must be a dashboard path such as /wallet"),
  idempotencyKey: uuid,
});
export type SellerMessageInput = z.input<typeof sellerMessageSchema>;

export type AdminResult<T, E extends string> = { success: true; data: T } | { success: false; error: E };
