/** Labels and messages for the admin seller account, stores and wallet panels (P9-01, P9-02). */
import type { AdminAuditAction } from "@workspace/lib/admin";

export const AUDIT_ACTION_LABELS: Record<AdminAuditAction, string> = {
  set_plan: "Plan changed",
  set_store_limit: "Store limit exception",
  set_fee_plan: "Fee plan changed",
  extend_trial: "Trial extended",
  grant_trial: "Trial eligibility granted",
  revoke_trial: "Trial eligibility revoked",
  set_commission_exempt: "Fee exemption changed",
  set_negative_limit: "Wallet negative limit",
  unpublish_store: "Store site unpublished",
  suspend_store: "Store suspended",
  unsuspend_store: "Store unsuspended",
  wallet_adjustment: "Wallet adjustment",
  approve_top_up: "Top-up approved",
  reject_top_up: "Top-up rejected",
  deactivate_coupon: "Coupon deactivated",
  reactivate_coupon: "Coupon reactivated",
  disconnect_integration: "Integration disconnected",
  clear_integration_error: "Integration error cleared",
  remove_domain: "Custom domain removed",
  assign_domain: "Custom domain assigned",
  unpublish_cms_item: "Blog/CMS item unpublished",
  set_ad_status: "Ad request status changed",
  update_template: "Template updated",
  set_default_template: "Default template changed",
  create_blog_post: "Blog post created",
  update_blog_post: "Blog post edited",
  delete_blog_post: "Blog post deleted",
  create_feature_request: "Roadmap card added",
  update_feature_request: "Roadmap card edited",
  set_feature_request_status: "Roadmap card moved",
  hide_feature_request: "Roadmap card hidden",
  unhide_feature_request: "Roadmap card shown again",
  referral_payout_paid: "Affiliate withdrawal paid",
  referral_payout_rejected: "Affiliate withdrawal rejected",
  referral_commissions_reversed: "Affiliate commissions reversed",
  referral_relocked: "Affiliate withdrawals locked again",
  referral_commission_reversed: "Affiliate commission reversed",
  partner_identity_verified: "Partner ID verified",
  partner_identity_rejected: "Partner ID rejected",
  identity_check_verified: "ID verified",
  identity_check_rejected: "ID rejected",
  identity_photos_opened: "ID photos opened",
  partner_suspended: "Partner suspended",
  partner_reopened: "Partner reopened",
  partner_terms_changed: "Partner commission changed",
  open_store_editor: "Website editor opened",
  publish_store_site: "Website published",
  unpublish_store_site: "Website unpublished",
  restore_store_revision: "Website revision restored to draft",
  discard_store_draft: "Website drafts discarded",
  change_store_page: "Website page changed",
  apply_store_template: "Website template applied or undone",
  update_store_details: "Store details edited",
  update_store_design: "Brand design edited (drafts)",
  update_store_social: "Social links edited",
  update_store_seo: "SEO settings edited",
  create_template: "Template created",
  publish_template_version: "Template version published",
  restore_template_version: "Template version restored",
  delete_template: "Template deleted",
  create_library_section: "Library section created",
  update_library_section: "Library section updated",
  publish_library_section: "Library section published",
  hide_library_section: "Library section hidden",
  delete_library_section: "Library section deleted",
  send_seller_notification: "Notification sent to seller",
  update_billing_settings: "Billing settings changed",
  enable_app_request: "App request enabled",
  decline_app_request: "App request declined",
  set_store_chat_pilot: "Tallaby Chat pilot changed",
  close_chat_account: "Chat account closed",
  end_chat_plan: "Chat plan ended",
  set_outside_chat: "chat.tallaby.com opened or closed",
  update_theme_request: "Theme request updated",
  publish_theme_review: "Theme review published",
  hide_theme_review: "Theme review hidden",
  change_store_subdomain: "Store subdomain changed",
  create_store_product: "Product added to the store",
  set_store_product_status: "Product published or hidden",
  trash_store_products: "Products moved to Trash",
  restore_store_products: "Products restored from Trash",
  tallaby_pay_payout_paid: "Tallaby Pay withdrawal paid",
  tallaby_pay_payout_rejected: "Tallaby Pay withdrawal rejected",
  tallaby_pay_payout_reversed: "Tallaby Pay withdrawal reversed",
  tallaby_pay_kyc_verified: "Tallaby Pay identity verified",
  tallaby_pay_kyc_rejected: "Tallaby Pay identity rejected",
  tallaby_pay_sale_refunded: "Tallaby Pay sale refunded",
  tallaby_pay_wallet_frozen: "Tallaby Pay earnings frozen",
  tallaby_pay_wallet_unfrozen: "Tallaby Pay earnings unfrozen",
  tallaby_pay_wallet_adjusted: "Tallaby Pay earnings adjusted",
  tallaby_pay_duplicate_refunded: "Tallaby Pay second payment refunded",
  tallaby_pay_refund_declined: "Tallaby Pay refund request declined",
  tallaby_pay_settings_updated: "Tallaby Pay settings changed",
  update_whatsapp_settings: "WhatsApp settings changed",
  retry_whatsapp_messages: "WhatsApp messages retried",
  retry_job: "Failed after-order work retried",
  set_job_outbox: "After-order work turned on or off",
  set_ai_model: "AI that answers sellers changed",
  submit_whatsapp_templates: "WhatsApp templates sent to Meta",
  set_cart_reminders: "Cart reminders turned on or off",
  souq_hide_product: "Product hidden from Tallaby Souq",
  souq_unhide_product: "Product shown on Tallaby Souq again",
  souq_hide_store: "Store hidden from Tallaby Souq",
  souq_unhide_store: "Store shown on Tallaby Souq again",
  set_seller_status: "Seller status changed",
  activate_fulfillment_service: "Fulfillment service activated",
  set_fulfillment_service_status: "Fulfillment service status changed",
  create_fulfillment_plan: "Fulfillment plan created",
  update_fulfillment_plan: "Fulfillment plan edited",
  set_fulfillment_review: "Fulfillment review changed",
  save_fulfillment_agreement: "Fulfillment agreement saved",
  set_order_status: "Order status changed",
  set_order_payment_status: "Order payment status changed",
  update_order_pricing: "Order prices edited",
  delete_order: "Order deleted",
  mark_cart_reminded: "Cart reminder marked as sent",
  update_product: "Product edited",
  approve_products: "Pending products approved",
  set_product_direct_checkout: "Product direct checkout changed",
  set_review_status: "Review status changed",
  create_category: "Category created",
  update_category: "Category edited",
  delete_category: "Category deleted",
  create_brand: "Brand created",
  update_brand: "Brand edited",
  set_brand_status: "Brand badges changed",
  create_coupon: "Coupon created",
  update_coupon: "Coupon edited",
  delete_coupon: "Coupon deleted",
  set_affiliate_status: "Affiliate turned on or off",
  approve_freelancer_service: "Freelancer service approved",
  reject_freelancer_service: "Freelancer service rejected",
  take_down_freelancer_service: "Freelancer service taken down",
  pause_freelancer: "Freelancer paused",
  unpause_freelancer: "Freelancer resumed",
  hide_freelancer_work: "Freelancer work hidden",
  unhide_freelancer_work: "Freelancer work shown again",
  hide_freelancer_rating: "Freelancer rating hidden",
  unhide_freelancer_rating: "Freelancer rating shown again",
  keep_freelancer_rating: "Reported freelancer rating kept",
  resolve_freelancer_report: "Freelancer report resolved",
  create_talent_category: "Freelancer category added",
  update_talent_category: "Freelancer category changed",
  update_talent_settings: "Freelancer settings changed",
  allow_talent_text: "Refused text allowed",
  refuse_talent_text: "Refused text not allowed",
  lift_talent_pause: "Sending pause ended",
  remove_talent_job: "Job removed",
  open_talent_chat: "Reported chat opened",
  resolve_talent_chat_report: "Chat report closed",
  stop_talent_chat: "Chat stopped",
  sales_member_created: "Employee added",
  sales_member_updated: "Employee edited",
  sales_member_status_set: "Employee status changed",
  sales_member_returned: "Employee came back",
  sales_member_last_day_set: "Employee's last day corrected",
  sales_member_invited_again: "Employee invited again",
  sales_member_invitation_asked: "Employee invitation asked for",
  sales_member_invitation_sent: "Employee invitation sent",
  sales_member_invitation_unknown: "Employee invitation may have been sent",
  sales_member_invitation_failed: "Employee invitation not sent",
  sales_plan_saved: "Bonus plan saved",
  sales_pay_changed: "Employee pay changed",
  sales_template_saved: "Sales template saved",
  sales_template_pay_changed: "Sales template salary changed",
  sales_access_granted: "Sales access given",
  sales_access_revoked: "Sales access removed",
  sales_merchant_moved: "Merchant given to an employee",
  sales_case_refused: "Merchant not given to an employee",
  sales_credit_decided: "Bonus credit decided",
  sales_settings_saved: "Sales settings saved",
  sales_leads_import_started: "Lead import started",
  sales_leads_imported: "Leads imported",
  sales_leads_exported: "Leads exported",
};

export function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action as AdminAuditAction] ?? action.replaceAll("_", " ");
}

/** Server error codes → admin-facing messages. */
export const ADMIN_ERROR_MESSAGES: Record<string, string> = {
  not_admin: "Only verified admins can make this change.",
  invalid_input: "Check the values and the reason, then try again.",
  not_found: "Seller or store not found.",
  no_change: "Nothing to change: the value is already set.",
  trial_not_started: "The trial has not started yet. Grant eligibility instead.",
  trial_already_started: "Eligibility can only change before the trial starts.",
  end_not_later: "The new end date must be later than the current one.",
  store_read_only: "Only an active store can be unpublished. Unsuspend or restore it first.",
  not_published: "This store has no published site.",
  wallet_not_active: "The store wallet is not active.",
  wallet_currency_changed: "This wallet's currency changed. Reload the page and try again.",
  already_sent: "This message was already sent.",
  generic: "Something went wrong. Try again.",
};

export const adminErrorMessage = (code: string) => ADMIN_ERROR_MESSAGES[code] ?? ADMIN_ERROR_MESSAGES.generic!;

export const SITE_STATUS_LABELS: Record<string, string> = {
  draft: "Never published",
  published: "Published",
  unpublished: "Unpublished",
};

export const TRIAL_STATE_LABELS: Record<string, string> = {
  none: "Not eligible",
  not_started: "Eligible, not started",
  active: "Active",
  ended: "Ended",
};

const CHANGE_VALUE_MAX = 32;
const CHANGE_FIELDS_MAX = 3;

const changeText = (value: unknown): string => {
  if (value === null || value === undefined || value === "") return "none";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
};

const shorten = (text: string) => (text.length > CHANGE_VALUE_MAX ? `${text.slice(0, CHANGE_VALUE_MAX - 1)}…` : text);

/** The fields an audit row changed, one `field: before → after` per line: a short version for the table and the full text. */
export function changeSummary(before: unknown, after: unknown): { short: string; full: string } {
  const from = (before && typeof before === "object" ? before : {}) as Record<string, unknown>;
  const to = (after && typeof after === "object" ? after : {}) as Record<string, unknown>;
  const changes = [...new Set([...Object.keys(from), ...Object.keys(to)])]
    .map((field) => ({ field, before: changeText(from[field]), after: changeText(to[field]) }))
    .filter((change) => change.before !== change.after);
  if (changes.length === 0) return { short: "—", full: "—" };
  const short = changes
    .slice(0, CHANGE_FIELDS_MAX)
    .map((change) => `${change.field}: ${shorten(change.before)} → ${shorten(change.after)}`);
  if (changes.length > CHANGE_FIELDS_MAX) short.push(`+${changes.length - CHANGE_FIELDS_MAX} more`);
  return {
    short: short.join("\n"),
    full: changes.map((change) => `${change.field}: ${change.before} → ${change.after}`).join("\n"),
  };
}

/** Compact "key: value" text for audit before/after JSON. */
export function describeChange(value: unknown): string {
  if (!value || typeof value !== "object") return "—";
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return "—";
  return entries.map(([key, v]) => `${key}: ${v === null ? "none" : String(v)}`).join(", ");
}
