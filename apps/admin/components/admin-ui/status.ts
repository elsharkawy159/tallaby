/** One map of every status the admin shows. Values are the enums and CHECKs in packages/db/src/drizzle/schema.ts. */

export type PillTone = "neutral" | "primary" | "warning" | "success" | "danger";

export type StatusKind =
  | "order"
  | "payment"
  | "site"
  | "store"
  | "seller"
  | "wallet"
  | "topUp"
  | "payout"
  | "commission"
  | "partner"
  | "salesMember"
  | "lead"
  | "domain"
  | "integration"
  | "request"
  | "ad"
  | "coupon"
  | "product"
  | "review"
  | "shipment"
  | "post"
  | "message"
  | "messageTemplate"
  | "aiCall";

export interface StatusMeta {
  label: string;
  tone: PillTone;
}

const meta = (label: string, tone: PillTone): StatusMeta => ({ label, tone });

/**
 * Tones: `warning` waits on someone or needs a look, `primary` is moving,
 * `success` is done and well, `danger` failed or was stopped, `neutral` is over
 * or not started.
 */
export const STATUS_MAP: Record<StatusKind, Record<string, StatusMeta>> = {
  // order_status
  order: {
    pending: meta("Pending", "warning"),
    payment_processing: meta("Awaiting payment", "warning"),
    confirmed: meta("Confirmed", "primary"),
    shipping_soon: meta("Shipping soon", "primary"),
    shipped: meta("Shipped", "primary"),
    out_for_delivery: meta("Out for delivery", "primary"),
    delivered: meta("Delivered", "success"),
    cancelled: meta("Cancelled", "danger"),
    refund_requested: meta("Refund requested", "warning"),
    refunded: meta("Refunded", "neutral"),
    returned: meta("Returned", "neutral"),
  },
  // payment_status
  payment: {
    pending: meta("Unpaid", "warning"),
    authorized: meta("Authorized", "primary"),
    paid: meta("Paid", "success"),
    collected: meta("Collected", "success"),
    failed: meta("Failed", "danger"),
    refunded: meta("Refunded", "neutral"),
    partially_refunded: meta("Partly refunded", "neutral"),
  },
  // stores.site_status
  site: {
    published: meta("Published", "success"),
    draft: meta("Never published", "neutral"),
    unpublished: meta("Switched off", "warning"),
  },
  // stores.status
  store: {
    active: meta("Active", "success"),
    archived: meta("Archived", "neutral"),
    suspended: meta("Suspended", "danger"),
  },
  // seller_status
  seller: {
    pending: meta("Pending", "warning"),
    approved: meta("Approved", "success"),
    suspended: meta("Suspended", "danger"),
    restricted: meta("Restricted", "warning"),
  },
  // wallet_status (Tallaby Pay wallets use the first two)
  wallet: {
    active: meta("Active", "success"),
    frozen: meta("Frozen", "danger"),
    closed: meta("Closed", "neutral"),
  },
  // wallet_top_up_status
  topUp: {
    pending: meta("Pending", "warning"),
    processing: meta("Processing", "primary"),
    succeeded: meta("Credited", "success"),
    failed: meta("Failed or rejected", "danger"),
    cancelled: meta("Cancelled", "neutral"),
  },
  // wallet_payout_status, tallaby_pay_payouts, referral_payouts
  payout: {
    requested: meta("Requested", "warning"),
    pending: meta("Pending", "warning"),
    approved: meta("Approved", "primary"),
    processing: meta("Processing", "primary"),
    completed: meta("Completed", "success"),
    paid: meta("Paid", "success"),
    rejected: meta("Rejected", "danger"),
    failed: meta("Failed", "danger"),
    reversed: meta("Reversed", "danger"),
    cancelled: meta("Cancelled", "neutral"),
  },
  // partners.status
  partner: {
    active: meta("Active", "success"),
    suspended: meta("Suspended", "danger"),
    closed: meta("Closed", "neutral"),
  },
  // sales_members_status_check
  salesMember: {
    invited: meta("Invited", "warning"),
    active: meta("Active", "success"),
    paused: meta("Paused", "danger"),
    ended: meta("Left", "neutral"),
  },
  // sales_leads_status_check. The employees read the same words (apps/partners, team.leads.statuses).
  lead: {
    new: meta("New", "warning"),
    contacted: meta("Contacted", "primary"),
    no_response: meta("No response", "neutral"),
    interested: meta("Interested", "primary"),
    follow_up: meta("Needs a follow-up", "warning"),
    not_interested: meta("Not interested", "neutral"),
    invited: meta("Invited", "primary"),
    registered: meta("Opened a store", "success"),
    paid: meta("First payment made", "success"),
  },
  // affiliate_commission_status
  commission: {
    pending: meta("Pending", "warning"),
    earned: meta("Earned", "success"),
    reversed: meta("Reversed", "danger"),
    cancelled: meta("Cancelled", "neutral"),
  },
  // seller_custom_domains.status
  domain: {
    pending: meta("Waiting for DNS", "warning"),
    active: meta("Active", "success"),
    failed: meta("Failing", "danger"),
  },
  // store_integrations.status
  integration: {
    connected: meta("Connected", "success"),
    error: meta("Error", "danger"),
    disconnected: meta("Disconnected", "neutral"),
  },
  // Everything a seller asks us for: ad campaigns, apps, themes, freelancers and
  // their reports, fulfillment, identity checks, account deletions, roadmap ideas.
  request: {
    pending: meta("Pending", "warning"),
    requested: meta("Requested", "warning"),
    new: meta("New", "warning"),
    submitted: meta("Submitted", "warning"),
    open: meta("Open", "warning"),
    waiting: meta("Waiting", "warning"),
    pending_contact: meta("To contact", "warning"),
    paused: meta("Paused", "warning"),
    under_review: meta("Under review", "primary"),
    awaiting_agreement: meta("Awaiting agreement", "primary"),
    contacted: meta("Contacted", "primary"),
    planned: meta("Planned", "primary"),
    in_progress: meta("In progress", "primary"),
    approved: meta("Approved", "success"),
    active: meta("Active", "success"),
    enabled: meta("Enabled", "success"),
    ready: meta("Ready", "success"),
    verified: meta("Verified", "success"),
    configured: meta("Configured", "success"),
    launched: meta("Launched", "success"),
    completed: meta("Completed", "neutral"),
    resolved: meta("Resolved", "neutral"),
    cancelled: meta("Cancelled", "neutral"),
    purged: meta("Deleted", "neutral"),
    rejected: meta("Rejected", "danger"),
    declined: meta("Declined", "danger"),
    // Fulfillment agreements
    draft: meta("Draft", "neutral"),
    proposed: meta("Proposed", "warning"),
    accepted: meta("Accepted", "primary"),
    superseded: meta("Superseded", "neutral"),
    terminated: meta("Terminated", "neutral"),
  },
  // ad_request_status, where a running campaign is "live"
  ad: {
    pending: meta("Pending", "warning"),
    approved: meta("Approved", "primary"),
    active: meta("Live", "success"),
    completed: meta("Completed", "neutral"),
    rejected: meta("Rejected", "danger"),
  },
  // Worked out from the switch and the dates (coupons.lib.ts)
  coupon: {
    active: meta("Active", "success"),
    scheduled: meta("Scheduled", "primary"),
    expired: meta("Expired", "neutral"),
    inactive: meta("Inactive", "neutral"),
  },
  // product_status
  product: {
    draft: meta("Draft", "neutral"),
    pending: meta("Pending", "warning"),
    active: meta("Active", "success"),
    rejected: meta("Rejected", "danger"),
  },
  // review_status
  review: {
    pending: meta("Pending", "warning"),
    approved: meta("Approved", "success"),
    rejected: meta("Rejected", "danger"),
    flagged: meta("Flagged", "warning"),
  },
  // shipment_status
  shipment: {
    pending: meta("Pending", "warning"),
    assigned: meta("Assigned", "primary"),
    out_for_delivery: meta("Out for delivery", "primary"),
    delivered: meta("Delivered", "success"),
    failed: meta("Failed", "danger"),
    returned: meta("Returned", "neutral"),
    cancelled: meta("Cancelled", "neutral"),
  },
  // A tallaby.com blog post: platformPostState (status and publish date)
  post: {
    draft: meta("Draft", "neutral"),
    scheduled: meta("Scheduled", "primary"),
    published: meta("Published", "success"),
    archived: meta("Archived", "neutral"),
  },
  // whatsapp_messages.status
  message: {
    queued: meta("Queued", "neutral"),
    sending: meta("Sending", "primary"),
    sent: meta("Sent", "primary"),
    delivered: meta("Delivered", "success"),
    read: meta("Read", "success"),
    failed: meta("Failed", "danger"),
    skipped: meta("Skipped", "neutral"),
    unknown: meta("Unknown result", "warning"),
  },
  // whatsapp_templates.status, as the provider reports it
  messageTemplate: {
    not_submitted: meta("Not submitted", "neutral"),
    pending: meta("Pending", "warning"),
    approved: meta("Approved", "success"),
    rejected: meta("Rejected", "danger"),
    paused: meta("Paused", "danger"),
    disabled: meta("Disabled", "danger"),
  },
  // ai_usage_logs.status
  aiCall: {
    ok: meta("OK", "success"),
    error: meta("Error", "danger"),
    blocked: meta("Blocked", "warning"),
  },
};

/** Label and tone of a status. An unknown one shows its own text in a neutral tone. */
export function statusMeta(kind: StatusKind, status: string | null | undefined): StatusMeta {
  if (!status) return { label: "—", tone: "neutral" };
  const map = STATUS_MAP[kind];
  if (Object.hasOwn(map, status)) return map[status]!;
  const text = status.replaceAll("_", " ").trim();
  return { label: text.charAt(0).toUpperCase() + text.slice(1), tone: "neutral" };
}
