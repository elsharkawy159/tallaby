import { createElement } from "react";
import { db, sql } from "@workspace/db";
import { TalentEmail, talentEmailSubject, type TalentEmailKind } from "@workspace/emails";
import type { TalentEmailEvent } from "@workspace/lib/orders";
import { talentOrigin } from "@workspace/lib/storefront/platform-hosts";
import { EMAIL_TYPES, type EmailType } from "../email-delivery";
import { sendOnce, type SendOnceResult } from "./send-once";

type Mail = { email: string | null; kind: TalentEmailKind; title: string; name: string | null; reason: string | null; path: string };

const TYPES: Record<TalentEmailEvent, EmailType> = {
  proposal_received: EMAIL_TYPES.talentProposalReceived,
  proposal_decided: EMAIL_TYPES.talentProposalDecided,
  job_invitation: EMAIL_TYPES.talentJobInvitation,
  text_reviewed: EMAIL_TYPES.talentTextReviewed,
  job_removed: EMAIL_TYPES.talentJobRemoved,
  quote_accepted: EMAIL_TYPES.talentQuoteAccepted,
  project_step: EMAIL_TYPES.talentProjectStep,
  review_received: EMAIL_TYPES.talentReviewReceived,
};

/** Who gets it and what it says, from the row as it is now. Nothing when the event isn't true (any more). */
const QUERIES: Record<TalentEmailEvent, (id: string) => ReturnType<typeof sql>> = {
  proposal_received: (id) => sql`
    SELECT trim(au.email) AS email, 'proposal_received' AS kind, j.title, f.display_name AS name, NULL AS reason, '/dashboard/jobs/' || j.id AS path
      FROM talent_proposals p JOIN talent_jobs j ON j.id = p.job_id JOIN auth.users au ON au.id = p.client_id JOIN freelancers f ON f.user_id = p.freelancer_id
     WHERE p.id = ${id}::uuid AND p.status IN ('submitted', 'shortlisted')`,
  proposal_decided: (id) => sql`
    SELECT trim(au.email) AS email, CASE p.status WHEN 'accepted' THEN 'proposal_accepted' ELSE 'proposal_rejected' END AS kind, j.title, c.display_name AS name, NULL AS reason,
           CASE p.status WHEN 'accepted' THEN '/dashboard/proposals' ELSE '/jobs' END AS path
      FROM talent_proposals p JOIN talent_jobs j ON j.id = p.job_id JOIN auth.users au ON au.id = p.freelancer_id LEFT JOIN talent_clients c ON c.user_id = p.client_id
     WHERE p.id = ${id}::uuid AND p.status IN ('accepted', 'rejected')`,
  job_invitation: (id) => sql`
    SELECT trim(au.email) AS email, 'job_invitation' AS kind, j.title, c.display_name AS name, NULL AS reason, '/jobs/' || j.short_id AS path
      FROM talent_invitations i JOIN talent_jobs j ON j.id = i.job_id JOIN auth.users au ON au.id = i.freelancer_id JOIN talent_clients c ON c.user_id = i.client_id
     WHERE i.id = ${id}::uuid AND j.status = 'open'`,
  text_reviewed: (id) => sql`
    SELECT trim(au.email) AS email,
           CASE WHEN b.decision = 'refused' THEN 'text_refused' WHEN b.job_id IS NOT NULL THEN 'job_allowed' ELSE 'proposal_allowed' END AS kind,
           j.title, NULL AS name, coalesce(p.admin_reason, j.admin_reason) AS reason,
           CASE WHEN b.job_id IS NULL THEN '/dashboard/proposals' WHEN b.decision = 'refused' THEN '/dashboard/jobs/' || j.id || '/edit' ELSE '/dashboard/jobs/' || j.id END AS path
      FROM talent_blocked_texts b LEFT JOIN talent_proposals p ON p.id = b.proposal_id JOIN talent_jobs j ON j.id = coalesce(b.job_id, p.job_id) JOIN auth.users au ON au.id = b.user_id
     WHERE b.id = ${id}::uuid AND b.decision IN ('allowed', 'refused')`,
  job_removed: (id) => sql`
    SELECT trim(au.email) AS email, 'job_removed' AS kind, j.title, NULL AS name, j.admin_reason AS reason, '/dashboard/jobs/' || j.id AS path
      FROM talent_jobs j JOIN auth.users au ON au.id = j.client_id
     WHERE j.id = ${id}::uuid AND j.status = 'removed'`,
  quote_accepted: (id) => sql`
    SELECT trim(au.email) AS email, 'quote_accepted' AS kind, p.title, c.display_name AS name, NULL AS reason, '/dashboard/projects/' || p.id AS path
      FROM talent_projects p JOIN auth.users au ON au.id = p.freelancer_id JOIN talent_clients c ON c.user_id = p.client_id
     WHERE p.quote_id = ${id}::uuid`,
  // To the one who didn't take the step. Starting the work is only in the bell.
  project_step: (id) => sql`
    SELECT trim(au.email) AS email,
           CASE e.kind WHEN 'delivered' THEN 'work_delivered' WHEN 'revision_requested' THEN 'changes_requested' WHEN 'completed' THEN 'work_completed' ELSE 'project_cancelled' END AS kind,
           p.title, CASE e.side WHEN 'hire' THEN c.display_name ELSE f.display_name END AS name, NULL AS reason, '/dashboard/projects/' || p.id AS path
      FROM talent_project_events e JOIN talent_projects p ON p.id = e.project_id
      JOIN auth.users au ON au.id = CASE e.side WHEN 'hire' THEN p.freelancer_id ELSE p.client_id END
      LEFT JOIN talent_clients c ON c.user_id = p.client_id LEFT JOIN freelancers f ON f.user_id = p.freelancer_id
     WHERE e.id = ${id}::uuid AND e.kind IN ('delivered', 'revision_requested', 'completed', 'cancelled')`,
  review_received: (id) => sql`
    SELECT trim(au.email) AS email, 'review_received' AS kind, p.title, c.display_name AS name, NULL AS reason, '/dashboard/projects/' || p.id AS path
      FROM freelancer_ratings r JOIN talent_projects p ON p.id = r.project_id JOIN auth.users au ON au.id = r.freelancer_id LEFT JOIN talent_clients c ON c.user_id = r.client_id
     WHERE r.id = ${id}::uuid AND r.hidden_at IS NULL`,
};

/**
 * Tells one side of a job or a project what the other side or our team did (ROADMAP.md
 * F-189d, F-189f). The caller posts only the event and an id; the address, the
 * names and the reason are read from the database here. Each event mails once.
 */
export async function sendTalentEmail({ event, id }: { event: TalentEmailEvent; id: string }): Promise<SendOnceResult> {
  const [mail] = [...((await db.execute(QUERIES[event](id))) as Iterable<Mail>)];
  if (!mail?.email) return { status: "skipped", reason: "not_found" };
  return sendOnce({
    emailType: TYPES[event],
    referenceId: id,
    recipient: mail.email,
    subject: talentEmailSubject(mail.kind),
    content: createElement(TalentEmail, { kind: mail.kind, title: mail.title, name: mail.name ?? "", reason: mail.reason, url: `${talentOrigin()}${mail.path}` }),
    metadata: { kind: mail.kind },
  });
}
