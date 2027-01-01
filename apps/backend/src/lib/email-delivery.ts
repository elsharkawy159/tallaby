import { db, emailDeliveries, and, eq, sql } from "@workspace/db";
import type { AutomaticEmailType } from "@workspace/lib/emails/policy";

export const EMAIL_TYPES = {
  orderConfirmation: "order_confirmation",
  /** reference_id = seller id; the trial never restarts, so once per seller. */
  feeTrialReminderT7: "fee_trial_reminder_t7",
  feeTrialReminderT1: "fee_trial_reminder_t1",
  /** reference_id = order id (one per order). */
  orderShipped: "order_shipped",
  orderDelivered: "order_delivered",
  orderCancelled: "order_cancelled",
  refundIssued: "refund_issued",
  /** reference_id = cart id. */
  abandonedCart: "abandoned_cart",
  /** reference_id = digitalDeliveryReferenceId(the links' tokens): once per set of links (F-108c). */
  digitalDelivery: "digital_delivery",
  /** reference_id = store_stock_subscriptions.id (one per alert, 0126). */
  backInStock: "back_in_stock",
  /** reference_id = store_email_campaign_recipients.id (F-16a, 0129). */
  storeCampaign: "store_campaign",
  /** reference_id = store_winback_sends.id (F-16e, 0129). */
  storeWinback: "store_winback",
  /** reference_id = store_cart_reminder_sends.id (F-158, 0221). */
  cartReminder: "cart_reminder",
  /** Seller test send of a campaign/win-back draft: fresh reference id; metadata.storeId feeds the daily cap. */
  storeCampaignTest: "store_campaign_test",
  /**
   * Seller mail per (order, seller): reference_id = the seller's first
   * order_items.id in that order, a stable uuid unique to the pair.
   */
  sellerNewOrder: "seller_new_order",
  sellerOrderCancelled: "seller_order_cancelled",
  sellerLowStock: "seller_low_stock",
  /** reference_id = seller_wallet_top_ups.id. */
  sellerWalletTopUp: "seller_wallet_top_up",
  /** reference_id = stores.id. */
  sellerStoreCreated: "seller_store_created",
  /** reference_id = sellers.id. F-104; no longer sent (F-113 replaced it), kept for its delivery rows. */
  sellerFirstWeek: "seller_first_week",
  /** reference_id = sellers.id: the trial emails, each once per seller, ever (F-113, F-126). */
  sellerStoreOfflineSoon: "seller_store_offline_soon",
  sellerStoreOffline: "seller_store_offline",
  sellerStoreOfflineReminder: "seller_store_offline_reminder",
  /** reference_id = weeklyInsightsReferenceId(seller id, week start), a derived uuid (F-113). */
  sellerWeeklyInsights: "seller_weekly_insights",
  /** reference_id = theme_requests.id: one per request and outcome (F-77, 0156). */
  themeRequestReady: "theme_request_ready",
  themeRequestDeclined: "theme_request_declined",
  /** reference_id = tallaby_pay_payouts.id: one per withdrawal and outcome (F-100g). */
  tallabyPayPayoutPaid: "tallaby_pay_payout_paid",
  tallabyPayPayoutRejected: "tallaby_pay_payout_rejected",
  /**
   * reference_id = a uuid derived from (seller id, the rejection's updated_at),
   * so each rejection of a resubmitted identity mails once.
   */
  tallabyPayKycRejected: "tallaby_pay_kyc_rejected",
  /** reference_id = seller_account_deletion_codes.id: one email per code (0207). */
  sellerAccountDeletionCode: "seller_account_deletion_code",
  affiliateSignInCode: "affiliate_sign_in_code",
  /** reference_id = store_staff.id: one email per staff row (F-09c, 0212). */
  storeStaffAdded: "store_staff_added",
  /** reference_id = a uuid derived from (service, decision, last_decision_at): one email per decision (F-182, 0223). */
  freelancerServiceReviewed: "freelancer_service_reviewed",
  /** Jobs and proposals on talent.tallaby.com (F-189d, 0229). reference_id = the proposal, invitation, refused text or job: one email each. */
  talentProposalReceived: "talent_proposal_received",
  talentProposalDecided: "talent_proposal_decided",
  talentJobInvitation: "talent_job_invitation",
  talentTextReviewed: "talent_text_reviewed",
  talentJobRemoved: "talent_job_removed",
  /** Quotes, projects and reviews there (F-189f, 0231). reference_id = the quote, the project event or the review. */
  talentQuoteAccepted: "talent_quote_accepted",
  talentProjectStep: "talent_project_step",
  talentReviewReceived: "talent_review_received",
  /** reference_id = a uuid derived from (conversation, person, last message): one email per unread message (F-189e, 0230). */
  talentMessageUnread: "talent_message_unread",
  /** Tallaby Partners (F-202a, 0242). reference_id = partner_notifications.id: one email per notification. */
  partnerMerchantSignedUp: "partner_merchant_signed_up",
  partnerFirstPayment: "partner_first_payment",
  partnerIdentityVerified: "partner_identity_verified",
  partnerIdentityRejected: "partner_identity_rejected",
  partnerPayoutPaid: "partner_payout_paid",
  partnerPayoutRejected: "partner_payout_rejected",
  /** reference_id = partner_close_codes.id: one email per code. */
  partnerCloseCode: "partner_close_code",
  /** Invites one of our own sales employees (F-202d). reference_id = the invitation's id in the audit log: one email each. */
  salesTeamInvitation: "sales_team_invitation",
  /** Invites of merchants (F-202d, 0252). reference_id = merchant_invites.email_ref: one email, whose tries share it while an answer is lost; metadata.inviteId is the invite. */
  merchantInvite: "merchant_invite",
  merchantInviteReminder: "merchant_invite_reminder",
  /** Tallaby Careers (F-203, 0244). reference_id = hr_emails.id: one email per application. */
  careersApplicationReceived: "careers_application_received",
  /** reference_id = hr_sign_in_codes.id: one email per code. */
  careersSignInCode: "careers_sign_in_code",
  /** reference_id = hr_emails.id: one email per person and change (0245). */
  careersInterviewScheduled: "careers_interview_scheduled",
  careersInterviewChanged: "careers_interview_changed",
  careersInterviewCancelled: "careers_interview_cancelled",
  careersInterviewReminder: "careers_interview_reminder",
  careersInterviewChangeAsked: "careers_interview_change_asked",
  /** reference_id = hr_emails.id: what the hiring team wrote to an applicant (0246). */
  careersMessage: "careers_message",
  /** Tallaby Chat for outside websites (F-206f, 0259). reference_id = a uuid derived from (account, kind, step, end date): one email each. */
  chatPlanEnds: "chat_plan_ends",
  chatStopped: "chat_stopped",
  chatDataDeleted: "chat_data_deleted",
} as const;

export type EmailType = (typeof EMAIL_TYPES)[keyof typeof EMAIL_TYPES];

// Every type must have a line in EMAIL_RULES, or this stops compiling.
type _EveryEmailHasARule = EmailType extends AutomaticEmailType ? true : never;
const _everyEmailHasARule: _EveryEmailHasARule = true;
void _everyEmailHasARule;

/**
 * Terminal-ness ranking for delivery statuses. Resend webhooks can arrive out
 * of order (a delayed `email.sent` after `email.delivered`), so a status only
 * moves forward — never backwards.
 */
const STATUS_RANK: Record<string, number> = {
  claimed: 0,
  sending: 1,
  sent: 2,
  delivered: 3,
  complained: 4,
  bounced: 5,
  failed: 6,
};

/** A send takes seconds; a claim still open after this lost its process. */
const CLAIM_STALE_MINUTES = 10;

export type EmailDeliveryRow = typeof emailDeliveries.$inferSelect;

export type ClaimResult =
  | { claimed: true; delivery: EmailDeliveryRow }
  | { claimed: false; existing: EmailDeliveryRow | null };

/**
 * Atomically claims the right to send one email for a (type, reference) pair.
 *
 * The unique index on (email_type, reference_id) makes this the single point
 * of duplicate protection: concurrent or retried callers race on the same
 * INSERT and exactly one of them wins the claim. Everyone else gets
 * `claimed: false` and must not send.
 */
export async function claimEmailDelivery(params: {
  emailType: EmailType;
  referenceId: string;
  recipient: string;
  metadata?: Record<string, unknown>;
}): Promise<ClaimResult> {
  const [row] = await db
    .insert(emailDeliveries)
    .values({
      emailType: params.emailType,
      referenceId: params.referenceId,
      recipient: params.recipient,
      status: "claimed",
      metadata: params.metadata ?? null,
    })
    .onConflictDoNothing({
      target: [emailDeliveries.emailType, emailDeliveries.referenceId],
    })
    .returning();

  if (row) {
    return { claimed: true, delivery: row };
  }

  // A claim whose process died before the send was recorded: the work may be
  // taken over, still under the same Resend idempotency key. Resend keeps keys
  // for 24 hours, so an older one is left alone rather than risk a second copy.
  const [takenOver] = await db
    .update(emailDeliveries)
    .set({ recipient: params.recipient, updatedAt: new Date().toISOString() })
    .where(
      and(
        eq(emailDeliveries.emailType, params.emailType),
        eq(emailDeliveries.referenceId, params.referenceId),
        eq(emailDeliveries.status, "claimed"),
        sql`${emailDeliveries.updatedAt} < now() - make_interval(mins => ${CLAIM_STALE_MINUTES})`,
        sql`${emailDeliveries.createdAt} > now() - interval '23 hours'`
      )
    )
    .returning();

  if (takenOver) {
    return { claimed: true, delivery: takenOver };
  }

  const existing = await db.query.emailDeliveries.findFirst({
    where: and(
      eq(emailDeliveries.emailType, params.emailType),
      eq(emailDeliveries.referenceId, params.referenceId)
    ),
  });

  return { claimed: false, existing: existing ?? null };
}

/** Records a successful hand-off to Resend. */
export async function markEmailSent(
  deliveryId: string,
  resendEmailId: string | null
): Promise<void> {
  const now = new Date().toISOString();
  await db
    .update(emailDeliveries)
    .set({
      status: "sent",
      resendEmailId,
      sentAt: now,
      errorMessage: null,
      updatedAt: now,
    })
    .where(eq(emailDeliveries.id, deliveryId));
}

/**
 * Records a failed send. The claim row is released (deleted) so a later retry
 * — a manual resend, or a re-run of the flow — can try again; leaving it in
 * place would permanently suppress the email after one transient provider
 * outage.
 */
export async function releaseFailedEmailDelivery(
  deliveryId: string,
  errorMessage: string
): Promise<void> {
  console.error(
    `email-delivery: releasing claim ${deliveryId} after send failure:`,
    errorMessage
  );
  await db.delete(emailDeliveries).where(eq(emailDeliveries.id, deliveryId));
}

const EVENT_TIMESTAMP_COLUMN: Record<string, keyof EmailDeliveryRow> = {
  sent: "sentAt",
  delivered: "deliveredAt",
  bounced: "bouncedAt",
  complained: "complainedAt",
  failed: "failedAt",
};

/**
 * Applies a webhook status to the delivery row, keeping the furthest-along
 * status. Idempotent: replaying the same event is a no-op beyond timestamps.
 */
export async function applyDeliveryStatus(params: {
  resendEmailId: string;
  status: string;
  occurredAt: string;
  errorMessage?: string | null;
}): Promise<EmailDeliveryRow | null> {
  const delivery = await db.query.emailDeliveries.findFirst({
    where: eq(emailDeliveries.resendEmailId, params.resendEmailId),
  });

  if (!delivery) return null;

  const currentRank = STATUS_RANK[delivery.status] ?? 0;
  const nextRank = STATUS_RANK[params.status] ?? 0;

  const timestampColumn = EVENT_TIMESTAMP_COLUMN[params.status];
  const updates: Partial<typeof emailDeliveries.$inferInsert> = {
    lastEventAt: params.occurredAt,
    updatedAt: new Date().toISOString(),
  };

  if (timestampColumn) {
    (updates as Record<string, unknown>)[timestampColumn] = params.occurredAt;
  }

  if (nextRank > currentRank) {
    updates.status = params.status;
  }

  if (params.errorMessage) {
    updates.errorMessage = params.errorMessage;
  }

  const [row] = await db
    .update(emailDeliveries)
    .set(updates)
    .where(eq(emailDeliveries.id, delivery.id))
    .returning();

  return row ?? null;
}

/** Convenience for tests/ops: look up a delivery by its domain reference. */
export async function findEmailDelivery(
  emailType: EmailType,
  referenceId: string
): Promise<EmailDeliveryRow | null> {
  const row = await db.query.emailDeliveries.findFirst({
    where: and(
      eq(emailDeliveries.emailType, emailType),
      eq(emailDeliveries.referenceId, referenceId)
    ),
  });
  return row ?? null;
}
