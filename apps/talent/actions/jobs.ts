"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import type { JobStatus, TalentJobInput } from "@workspace/lib/freelancers";
import { askTalentReview, inviteFreelancer, saveTalentJob, setTalentJobStatus } from "@workspace/lib/freelancers/server";
import { sendTalentEmail } from "@workspace/lib/orders";
import { ownAction } from "@/lib/own-action.server";
import type { ActionResult } from "@/lib/own-action.types";

/** With `publish` the job is checked and goes live at once. A refused one is kept for its author. */
export async function saveJob(id: string, input: TalentJobInput, publish: boolean): Promise<ActionResult<{ status: JobStatus }>> {
  return ownAction("job save", (userId) => saveTalentJob(userId, id, input, publish === true));
}

export async function setJobStatus(id: string, to: JobStatus): Promise<ActionResult> {
  const result = await ownAction("job status", (userId) => setTalentJobStatus(userId, id, to));
  if (!result.error) refresh();
  return result;
}

export async function askJobReview(jobId: string): Promise<ActionResult> {
  const result = await ownAction("job review", (userId) => askTalentReview(userId, { jobId }));
  if (!result.error) refresh();
  return result;
}

/** Asking the same person twice sends one email. */
export async function inviteToJob(jobId: string, freelancerId: string): Promise<ActionResult> {
  const result = await ownAction("job invitation", (userId) => inviteFreelancer(userId, jobId, freelancerId));
  if (result.error !== null) return result;
  const { invitationId } = result;
  if (invitationId) after(() => sendTalentEmail("job_invitation", invitationId));
  refresh();
  return { error: null };
}
