"use server";

import { after } from "next/server";
import type { TalentMessageInput } from "@workspace/lib/freelancers";
import { readTalentChat, readTalentNotifications, reportTalentChat, sendTalentMessage, setChatBlocked, setMessageEmails } from "@workspace/lib/freelancers/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { sessionUserId } from "@/lib/auth/session.server";
import { live } from "@/lib/live.server";
import { ownAction } from "@/lib/own-action.server";
import type { ActionResult } from "@/lib/own-action.types";

const sends = createSharedRateLimiter({ name: "talent-message", limit: 60, windowMs: 10 * 60_000 });
const reads = createSharedRateLimiter({ name: "talent-read", limit: 600, windowMs: 10 * 60_000 });

const tell = (...userIds: (string | null)[]) => after(() => Promise.all(userIds.map((id) => id && live.send(id))));

/** Checked and delivered at once, or refused with the reason. */
export async function sendMessage(input: TalentMessageInput): Promise<ActionResult<{ conversationId: string }>> {
  let sender = "";
  const result = await ownAction("message send", async (userId) => {
    sender = userId;
    return (await sends.consume(userId)).ok ? sendTalentMessage(userId, input) : { success: false as const, error: "rate_limited" as const };
  });
  if (result.error !== null) return result;
  tell(sender, result.otherId);
  return { error: null, conversationId: result.conversationId };
}

/** The person has the conversation open and saw it up to `seq`. */
export async function readChat(conversationId: string, seq: number): Promise<void> {
  const userId = await sessionUserId();
  if (!userId || !(await reads.consume(userId)).ok) return;
  const otherId = await readTalentChat(userId, conversationId, seq);
  if (otherId) tell(userId, otherId);
}

export async function blockChat(conversationId: string, blocked: boolean): Promise<ActionResult> {
  const result = await ownAction("chat block", (userId) => setChatBlocked(userId, conversationId, blocked === true));
  if (result.error !== null) return result;
  tell(result.otherId);
  return { error: null };
}

export async function reportChat(conversationId: string, reason: string): Promise<ActionResult> {
  return ownAction("chat report", (userId) => reportTalentChat(userId, conversationId, reason));
}

/** The list was opened, so all of it is read. */
export async function readBell(): Promise<void> {
  const userId = await sessionUserId();
  if (!userId || !(await reads.consume(userId)).ok) return;
  await readTalentNotifications(userId);
  tell(userId);
}

export async function saveMessageEmails(on: boolean): Promise<ActionResult> {
  return ownAction("message emails", async (userId) => {
    await setMessageEmails(userId, on === true);
    return { success: true as const };
  });
}
