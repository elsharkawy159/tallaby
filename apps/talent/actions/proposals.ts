"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import type { TalentProposalInput } from "@workspace/lib/freelancers";
import { askTalentReview, decideTalentProposal, sendTalentProposal, shortlistTalentProposal, withdrawTalentProposal } from "@workspace/lib/freelancers/server";
import { sendTalentEmail } from "@workspace/lib/orders";
import { ownAction } from "@/lib/own-action.server";
import type { ActionResult } from "@/lib/own-action.types";

/** A proposal that passes the check reaches the client now. A refused one is kept, so the page is read again for it too. */
export async function sendProposal(jobId: string, input: TalentProposalInput): Promise<ActionResult> {
  const result = await ownAction("proposal send", (userId) => sendTalentProposal(userId, jobId, input));
  if (!result.error || result.error === "text_blocked") refresh();
  if (result.error !== null) return result;
  const { proposalId } = result;
  after(() => sendTalentEmail("proposal_received", proposalId));
  return { error: null };
}

export async function withdrawProposal(id: string): Promise<ActionResult> {
  const result = await ownAction("proposal withdraw", (userId) => withdrawTalentProposal(userId, id));
  if (!result.error) refresh();
  return result;
}

export async function askProposalReview(proposalId: string): Promise<ActionResult> {
  const result = await ownAction("proposal review", (userId) => askTalentReview(userId, { proposalId }));
  if (!result.error) refresh();
  return result;
}

export async function shortlistProposal(id: string, shortlisted: boolean): Promise<ActionResult> {
  const result = await ownAction("proposal shortlist", (userId) => shortlistTalentProposal(userId, id, shortlisted === true));
  if (!result.error) refresh();
  return result;
}

export async function decideProposal(id: string, accept: boolean): Promise<ActionResult> {
  const result = await ownAction("proposal decision", (userId) => decideTalentProposal(userId, id, accept === true));
  if (result.error) return result;
  after(() => sendTalentEmail("proposal_decided", id));
  refresh();
  return result;
}
