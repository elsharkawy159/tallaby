"use server";

import { revalidatePath } from "next/cache";
import { logServerError } from "@workspace/db/log";
import {
  decideFreelancerService,
  resolveFreelancerReport,
  setFreelancerPaused,
  setFreelancerRatingHidden,
  setFreelancerWorkHidden,
  takeDownFreelancerService,
  type FreelancerAdminError,
} from "@workspace/lib/admin/server";
import { FREELANCER_REASON_MAX, FREELANCER_REASON_MIN } from "@workspace/lib/freelancers";
import { sendFreelancerServiceReviewedEmail } from "@workspace/lib/orders";
import { validateAdminAccess } from "@/lib/auth/admin-auth";

/**
 * Admin › Freelancers (ROADMAP.md F-182). The admin comes from the session,
 * never from the client, and the server functions check the role again.
 */

type ActionResult = { success: true; message: string } | { success: false; error: string };
type Outcome = { success: true; changed?: boolean; stillPaused?: true } | { success: false; error: FreelancerAdminError };

const ERRORS: Record<FreelancerAdminError, string> = {
  not_admin: "You don't have permission to manage freelancers.",
  not_found: "This no longer exists. Reload the page.",
  changed: "This service changed since you opened it. Reload the page and look again.",
  reason_required: `Write a reason (${FREELANCER_REASON_MIN} to ${FREELANCER_REASON_MAX} characters).`,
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

export async function resolveReportAction(input: { reportId: string }): Promise<ActionResult> {
  return run("freelancer report", (adminId) => resolveFreelancerReport(adminId, String(input?.reportId ?? "")), () => "Report resolved.");
}
