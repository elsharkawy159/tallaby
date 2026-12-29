"use server";

import { revalidatePath } from "next/cache";
import { logServerError } from "@workspace/db/log";
import {
  decideFreelancerService,
  decideTalentReview,
  liftTalentPause,
  readReportedChat,
  removeTalentJob,
  resolveFreelancerReport,
  resolveTalentChatReport,
  saveTalentCategory,
  saveTalentSettings,
  setFreelancerPaused,
  keepFreelancerRating,
  setFreelancerRatingHidden,
  setFreelancerWorkHidden,
  takeDownFreelancerService,
  TALENT_BLOCKED_WORDS_MAX,
  TALENT_MAX_SERVICES_LIMIT,
  type AdminChatMessage,
  type FreelancerAdminError,
  type TalentAdminError,
  type TalentCategoryInput,
  type TalentChatAdminError,
  type TalentJobsAdminError,
  type TalentSettingsInput,
} from "@workspace/lib/admin/server";
import { FREELANCER_REASON_MAX, FREELANCER_REASON_MIN } from "@workspace/lib/freelancers";
import { sendFreelancerServiceReviewedEmail, sendTalentEmail, type TalentEmailEvent } from "@workspace/lib/orders";
import { validateAdminAccess } from "@/lib/auth/admin-auth";

/**
 * Admin › Freelancers (ROADMAP.md F-182). The admin comes from the session,
 * never from the client, and the server functions check the role again.
 */

type ActionResult = { success: true; message: string } | { success: false; error: string };
type AnyError = FreelancerAdminError | TalentAdminError | TalentJobsAdminError | TalentChatAdminError;
type Outcome = { success: true; changed?: boolean; stillPaused?: true; sentProposalId?: string | null } | { success: false; error: AnyError };

const ERRORS: Record<AnyError, string> = {
  not_admin: "You don't have permission to manage freelancers.",
  not_found: "This no longer exists. Reload the page.",
  changed: "This changed since you opened it. Reload the page and look again.",
  reason_required: `Write a reason (${FREELANCER_REASON_MIN} to ${FREELANCER_REASON_MAX} characters).`,
  invalid_input: "Check what you typed and try again.",
  exists: "A category with this English name already exists.",
  bad_parent: "Pick a main category that isn't inside another one. A category that has subcategories stays a main one.",
};

async function run(what: string, work: (adminId: string) => Promise<Outcome>, done: (result: Extract<Outcome, { success: true }>) => string | Promise<string>): Promise<ActionResult> {
  let adminId: string;
  try {
    adminId = (await validateAdminAccess("canManageUsers")).id;
  } catch {
    return { success: false, error: ERRORS.not_admin };
  }
  try {
    const result = await work(adminId);
    if (!result.success) return { success: false, error: ERRORS[result.error] };
    revalidatePath("/freelancers");
    return { success: true, message: result.changed === false ? "Nothing changed." : await done(result) };
  } catch (error) {
    logServerError("admin", `${what} failed`, {}, error);
    return { success: false, error: "Something went wrong. Try again." };
  }
}

/** After the decision is saved, and best effort: a failed email never undoes it. */
async function emailed(serviceId: string, said: string): Promise<string> {
  try {
    const sent = await sendFreelancerServiceReviewedEmail(serviceId);
    if (sent.success) return `${said} The freelancer was emailed.`;
    logServerError("admin", "freelancer service email failed", { serviceId }, new Error(sent.error ?? "email failed"));
  } catch (error) {
    logServerError("admin", "freelancer service email failed", { serviceId }, error);
  }
  return `${said} The email to the freelancer could not be sent.`;
}

export async function decideServiceAction(input: { serviceId: string; version: number; approve: boolean; reason?: string }): Promise<ActionResult> {
  const serviceId = String(input?.serviceId ?? "");
  const approve = input?.approve === true;
  return run(
    "freelancer service decision",
    (adminId) => decideFreelancerService(adminId, { serviceId, version: Number(input?.version), approve, reason: input?.reason }),
    () => emailed(serviceId, approve ? "Approved." : "Rejected."),
  );
}

export async function takeDownServiceAction(input: { serviceId: string; reason: string }): Promise<ActionResult> {
  const serviceId = String(input?.serviceId ?? "");
  return run("freelancer service take-down", (adminId) => takeDownFreelancerService(adminId, serviceId, input?.reason), () => emailed(serviceId, "Taken down."));
}

export async function setPausedAction(input: { userId: string; paused: boolean; reason?: string }): Promise<ActionResult> {
  const paused = input?.paused === true;
  return run(
    "freelancer pause",
    (adminId) => setFreelancerPaused(adminId, String(input?.userId ?? ""), paused, input?.reason),
    (result) => (paused ? "Paused." : result.stillPaused ? "Your pause ended. The freelancer had also paused the profile, so it stays hidden until they resume it." : "Resumed."),
  );
}

export async function setWorkHiddenAction(input: { workId: string; hidden: boolean }): Promise<ActionResult> {
  const hidden = input?.hidden === true;
  return run("freelancer work", (adminId) => setFreelancerWorkHidden(adminId, String(input?.workId ?? ""), hidden), () => (hidden ? "Work hidden." : "Work shown."));
}

export async function setRatingHiddenAction(input: { ratingId: string; hidden: boolean; reason?: string }): Promise<ActionResult> {
  const hidden = input?.hidden === true;
  return run(
    "freelancer rating",
    (adminId) => setFreelancerRatingHidden(adminId, String(input?.ratingId ?? ""), hidden, input?.reason),
    () => (hidden ? "Rating hidden." : "Rating shown."),
  );
}

export async function keepRatingAction(input: { ratingId: string }): Promise<ActionResult> {
  return run("freelancer rating report", (adminId) => keepFreelancerRating(adminId, String(input?.ratingId ?? "")), () => "Rating kept.");
}

export async function resolveReportAction(input: { reportId: string }): Promise<ActionResult> {
  return run("freelancer report", (adminId) => resolveFreelancerReport(adminId, String(input?.reportId ?? "")), () => "Report resolved.");
}

/** Opens a reported conversation. The opening is written to the audit log before anything is shown. */
export async function readChatAction(input: { reportId: string }): Promise<{ success: true; messages: AdminChatMessage[]; more: boolean } | { success: false; error: string }> {
  let adminId: string;
  try {
    adminId = (await validateAdminAccess("canManageUsers")).id;
  } catch {
    return { success: false, error: ERRORS.not_admin };
  }
  try {
    const result = await readReportedChat(adminId, String(input?.reportId ?? ""));
    return result.success ? result : { success: false, error: ERRORS[result.error] };
  } catch (error) {
    logServerError("admin", "reported chat failed", {}, error);
    return { success: false, error: "Something went wrong. Try again." };
  }
}

export async function resolveChatAction(input: { reportId: string; stop: boolean }): Promise<ActionResult> {
  const stop = input?.stop === true;
  return run("chat report", (adminId) => resolveTalentChatReport(adminId, String(input?.reportId ?? ""), stop), () => (stop ? "Conversation stopped." : "Report resolved."));
}

/** One email about a job or a proposal: best effort, after the change is saved. */
async function talentEmailed(event: TalentEmailEvent, id: string): Promise<boolean> {
  try {
    const sent = await sendTalentEmail(event, id);
    if (sent.success) return true;
    logServerError("admin", "talent email failed", { event, id }, new Error(sent.error ?? "email failed"));
  } catch (error) {
    logServerError("admin", "talent email failed", { event, id }, error);
  }
  return false;
}

const withEmail = (said: string, sent: boolean) => `${said} ${sent ? "The author was emailed." : "The email to the author could not be sent."}`;

export async function decideTalentReviewAction(input: { reviewId: string; allow: boolean; reason?: string }): Promise<ActionResult> {
  const reviewId = String(input?.reviewId ?? "");
  const allow = input?.allow === true;
  return run(
    "talent review",
    (adminId) => decideTalentReview(adminId, { reviewId, allow, reason: input?.reason }),
    async ({ sentProposalId }) => {
      const [author] = await Promise.all([talentEmailed("text_reviewed", reviewId), sentProposalId && talentEmailed("proposal_received", sentProposalId)]);
      return withEmail(!allow ? "Refused." : sentProposalId ? "Allowed. The client has the proposal." : "Allowed. The job is live.", author);
    },
  );
}

export async function liftPauseAction(input: { userId: string }): Promise<ActionResult> {
  return run("talent pause", (adminId) => liftTalentPause(adminId, String(input?.userId ?? "")), () => "They can post and send again.");
}

export async function removeJobAction(input: { jobId: string; reason: string }): Promise<ActionResult> {
  const jobId = String(input?.jobId ?? "");
  return run("talent job removal", (adminId) => removeTalentJob(adminId, jobId, input?.reason), async () => withEmail("Job removed.", await talentEmailed("job_removed", jobId)));
}

/** `key` null adds a category. */
export async function saveCategoryAction(key: string | null, input: TalentCategoryInput): Promise<ActionResult> {
  return run("talent category", (adminId) => saveTalentCategory(adminId, key === null ? null : String(key), input), () => (key === null ? "Category added." : "Category saved."));
}

export async function saveSettingsAction(input: TalentSettingsInput): Promise<ActionResult> {
  const result = await run("talent settings", (adminId) => saveTalentSettings(adminId, input), () => "Settings saved.");
  if (result.success || result.error !== ERRORS.invalid_input) return result;
  return { success: false, error: `Use 1 to ${TALENT_MAX_SERVICES_LIMIT} services, 1 to 100 proposals, 1 to 50 open jobs, 2 to 50 refused texts, and up to ${TALENT_BLOCKED_WORDS_MAX} words of 2 to 60 characters.` };
}
