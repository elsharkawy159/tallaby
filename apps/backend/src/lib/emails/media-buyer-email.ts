import { createHash } from "node:crypto";
import { createElement } from "react";
import { db, sql } from "@workspace/db";
import { MediaBuyerReviewedEmail, mediaBuyerReviewedSubject } from "@workspace/emails";
import { EMAIL_TYPES } from "../email-delivery";
import { sendOnce, type SendOnceResult } from "./send-once";

/** A uuid derived from the decision, so each approve or reject mails once and a later one mails again. */
function reviewReferenceId(userId: string, status: string, updatedAt: string): string {
  const hex = createHash("md5").update(`media_buyer_reviewed:${userId.toLowerCase()}:${status}:${updatedAt}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * "Your media buyer profile was approved / rejected" (ROADMAP.md F-151, 0215).
 * Admin posts the buyer's id after the status change commits; the profile is
 * re-read here: it must be approved or rejected right now, and the address and
 * the reason are the row's own, never from the request. A pause sends nothing.
 */
export async function sendMediaBuyerReviewed(input: { userId: string }): Promise<SendOnceResult> {
  const rows = [
    ...((await db.execute(sql`
      SELECT trim(email) AS email, status, reject_reason, updated_at::text AS updated_at
        FROM media_buyers
       WHERE user_id = ${input.userId}::uuid
         AND status IN ('approved', 'rejected')
    `)) as Iterable<{ email: string | null; status: string; reject_reason: string | null; updated_at: string }>),
  ];
  const row = rows[0];
  if (!row?.email) return { status: "skipped", reason: "not_found" };
  const outcome = row.status === "approved" ? "approved" : "rejected";

  return sendOnce({
    emailType: EMAIL_TYPES.mediaBuyerReviewed,
    referenceId: reviewReferenceId(input.userId, row.status, row.updated_at),
    recipient: row.email,
    subject: mediaBuyerReviewedSubject(outcome),
    content: createElement(MediaBuyerReviewedEmail, {
      outcome,
      reason: row.reject_reason,
      directoryUrl: "https://tallaby.com/media-buyers",
    }),
    metadata: { outcome },
  });
}
