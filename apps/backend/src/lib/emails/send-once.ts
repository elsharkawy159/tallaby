import type { ReactElement } from "react";
import { chargeOrderNotification, decideEmail } from "@workspace/lib/emails/policy";
import { sendEmail, type EmailAccount, type EmailAttachment } from "../resend";
import {
  claimEmailDelivery,
  markEmailSent,
  releaseFailedEmailDelivery,
  type EmailType,
} from "../email-delivery";

export type SendOnceResult =
  | { status: "sent"; emailId: string | null }
  /** `inProgress`: another call holds the claim and hasn't sent yet (it may still fail and give it back), or just gave it back. */
  | { status: "duplicate"; inProgress?: boolean }
  | { status: "skipped"; reason: string };

/**
 * Sends one lifecycle email at most once per (type, reference): the
 * `email_deliveries` claim stops retries and concurrent callers, and the
 * Resend idempotency key catches anything that slips past it. A failed send
 * releases the claim so a later call can try again.
 *
 * Every email asks the policy first (docs/email-inventory.md), before any claim,
 * so a paused one can be turned back on later. Order emails pass `order`.
 */
export async function sendOnce(params: {
  emailType: EmailType;
  referenceId: string;
  recipient: string;
  subject: string;
  content: ReactElement;
  from?: string;
  fromName?: string;
  replyTo?: string;
  metadata?: Record<string, unknown>;
  /** Extra mail headers, e.g. List-Unsubscribe for a one-click opt-out. */
  headers?: Record<string, string>;
  attachments?: EmailAttachment[];
  /** As in `sendEmail`. */
  tags?: { name: string; value: string }[];
  account?: EmailAccount;
  /** A customer order email: decides the subscription check and the per-order charge. */
  order?: { id: string; storeId: string | null };
}): Promise<SendOnceResult> {
  const decision = await decideEmail(params.emailType, params.order?.storeId ?? null, params.order?.id);
  if (decision.action === "skip") return { status: "skipped", reason: decision.reason };

  const claim = await claimEmailDelivery({
    emailType: params.emailType,
    referenceId: params.referenceId,
    recipient: params.recipient,
    ...(params.metadata ? { metadata: params.metadata } : {}),
  });
  if (!claim.claimed) return { status: "duplicate", ...((!claim.existing || claim.existing.status === "claimed") && { inProgress: true }) };

  try {
    const { id } = await sendEmail({
      decision,
      to: params.recipient,
      subject: params.subject,
      content: params.content,
      ...(params.from ? { from: params.from } : {}),
      ...(params.fromName ? { fromName: params.fromName } : {}),
      ...(params.replyTo ? { replyTo: params.replyTo } : {}),
      ...(params.headers ? { headers: params.headers } : {}),
      ...(params.attachments ? { attachments: params.attachments } : {}),
      ...(params.tags ? { tags: params.tags } : {}),
      ...(params.account ? { account: params.account } : {}),
      idempotencyKey: `${params.emailType}:${params.referenceId}`,
    });
    await markEmailSent(claim.delivery.id, id);
    if (decision.charge && params.order?.storeId) {
      await chargeOrderNotification({ orderId: params.order.id, storeId: params.order.storeId });
    }
    return { status: "sent", emailId: id };
  } catch (error) {
    await releaseFailedEmailDelivery(
      claim.delivery.id,
      error instanceof Error ? error.message : String(error),
    ).catch((releaseError) => {
      console.error(`email ${params.emailType}: claim release failed`, releaseError);
    });
    throw error;
  }
}
