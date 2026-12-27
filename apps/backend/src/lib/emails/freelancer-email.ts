import { createHash } from "node:crypto";
import { createElement } from "react";
import { db, sql } from "@workspace/db";
import { FREELANCER_SERVICE_OUTCOMES, FreelancerServiceReviewedEmail, freelancerServiceReviewedSubject } from "@workspace/emails";
import { freelancersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { EMAIL_TYPES } from "../email-delivery";
import { sendOnce, type SendOnceResult } from "./send-once";

/** A uuid derived from the decision, so each one mails once and a later one mails again. */
function decisionReferenceId(serviceId: string, decision: string, decidedAt: string): string {
  const hex = createHash("md5").update(`freelancer_service_reviewed:${serviceId.toLowerCase()}:${decision}:${decidedAt}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Tells a freelancer what Admin decided about a service (ROADMAP.md F-182,
 * 0223). Admin posts the service id after the decision commits. The decision,
 * the reason and the address (the account's login email, never the one sellers
 * see) are read from the database here, never from the request.
 */
export async function sendFreelancerServiceReviewed(input: { serviceId: string }): Promise<SendOnceResult> {
  const [row] = [
    ...((await db.execute(sql`
      SELECT trim(au.email) AS email, s.last_decision AS decision, s.last_decision_at::text AS decided_at,
             CASE WHEN s.last_decision = 'changes_rejected' THEN coalesce(s.pending_changes ->> 'title', s.title) ELSE s.title END AS title,
             CASE WHEN s.last_decision = 'changes_rejected' THEN s.changes_reject_reason ELSE s.reject_reason END AS reason
        FROM freelancer_services s
        JOIN auth.users au ON au.id = s.freelancer_id
       WHERE s.id = ${input.serviceId}::uuid AND s.deleted_at IS NULL AND s.last_decision_at IS NOT NULL
    `)) as Iterable<{ email: string | null; decision: string | null; decided_at: string; title: string; reason: string | null }>),
  ];
  const outcome = FREELANCER_SERVICE_OUTCOMES.find((key) => key === row?.decision);
  if (!row?.email || !outcome) return { status: "skipped", reason: "not_found" };

  return sendOnce({
    emailType: EMAIL_TYPES.freelancerServiceReviewed,
    referenceId: decisionReferenceId(input.serviceId, outcome, row.decided_at),
    recipient: row.email,
    subject: freelancerServiceReviewedSubject(outcome),
    content: createElement(FreelancerServiceReviewedEmail, { outcome, title: row.title, reason: row.reason, servicesUrl: `${freelancersOrigin()}/services` }),
    metadata: { outcome },
  });
}
