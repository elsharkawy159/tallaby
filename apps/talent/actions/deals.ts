"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import type { ProjectMoveInput, TalentQuoteInput, TalentRequestInput, TalentReviewInput } from "@workspace/lib/freelancers";
import { decideTalentQuote, endTalentRequest, moveTalentProject, replyToTalentReview, reportTalentReview, requestTalentService, saveTalentReview, sendTalentQuote, withdrawTalentQuote } from "@workspace/lib/freelancers/server";
import { sendTalentEmail } from "@workspace/lib/orders";
import { createSharedRateLimiter } from "@workspace/redis";
import { live } from "@/lib/live.server";
import { ownAction } from "@/lib/own-action.server";
import type { ActionResult } from "@/lib/own-action.types";

/* Requests, quotes, projects and reviews (F-189f). Each check of who may do what is in the shared functions. */

const sends = createSharedRateLimiter({ name: "talent-deal", limit: 30, windowMs: 10 * 60_000 });
const limited = { success: false as const, error: "rate_limited" as const };

/** The other person's open pages look again. The one who pressed refreshes by themself. */
const tell = (userId: string) => after(() => live.send(userId));

export async function requestService(input: TalentRequestInput): Promise<ActionResult<{ conversationId: string }>> {
  const result = await ownAction("service request", async (userId) => ((await sends.consume(userId)).ok ? requestTalentService(userId, input) : limited));
  if (result.error !== null) return result;
  tell(result.otherId);
  return { error: null, conversationId: result.conversationId };
}

export async function sendQuote(input: TalentQuoteInput): Promise<ActionResult> {
  const result = await ownAction("quote send", async (userId) => ((await sends.consume(userId)).ok ? sendTalentQuote(userId, input) : limited));
  if (result.error !== null) return result;
  tell(result.otherId);
  return { error: null };
}

/** Declined by the freelancer, or taken back by the client. */
export async function endRequest(id: string): Promise<ActionResult> {
  return told(await ownAction("request end", (userId) => endTalentRequest(userId, id)));
}

export async function withdrawQuote(id: string): Promise<ActionResult> {
  return told(await ownAction("quote withdraw", (userId) => withdrawTalentQuote(userId, id)));
}

export async function decideQuote(id: string, accept: boolean): Promise<ActionResult> {
  const result = await ownAction("quote decision", (userId) => decideTalentQuote(userId, id, accept === true));
  if (result.error === null && result.projectId) after(() => sendTalentEmail("quote_accepted", id));
  return told(result);
}

function told(result: ActionResult<{ otherId: string }>): ActionResult {
  if (result.error !== null) return result;
  tell(result.otherId);
  refresh();
  return { error: null };
}

export async function moveProject(id: string, input: ProjectMoveInput): Promise<ActionResult> {
  const result = await ownAction("project step", (userId) => moveTalentProject(userId, id, input));
  if (result.error === null) {
    const { eventId } = result;
    after(() => sendTalentEmail("project_step", eventId));
  }
  return told(result);
}

export async function saveReview(projectId: string, input: TalentReviewInput): Promise<ActionResult> {
  const result = await ownAction("review save", (userId) => saveTalentReview(userId, projectId, input));
  if (result.error !== null) return result;
  const { reviewId } = result;
  after(() => sendTalentEmail("review_received", reviewId));
  refresh();
  return { error: null };
}

export async function replyReview(id: string, reply: string): Promise<ActionResult> {
  const result = await ownAction("review reply", (userId) => replyToTalentReview(userId, id, reply));
  if (!result.error) refresh();
  return result;
}

export async function reportReview(id: string, reason: string): Promise<ActionResult> {
  const result = await ownAction("review report", (userId) => reportTalentReview(userId, id, reason));
  if (!result.error) refresh();
  return result;
}
