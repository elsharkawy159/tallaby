"use server";

import { headers } from "next/headers";
import { pushEndpointInputSchema, pushSubscriptionInputSchema } from "@workspace/lib/push";
import { parseMutedTopics, type AdminTopic } from "@workspace/lib/notifications";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import {
  deleteAdminPushSubscription,
  getMutedTopics,
  getVapidConfig,
  saveAdminPushSubscription,
  sendAdminTestPush,
  setMutedTopics,
} from "@/lib/push/admin-push.server";

/**
 * Browser alerts for the admin bell (ROADMAP.md F-06e, 0131). The admin always
 * comes from the session; the browser only sends its own push subscription.
 */

export type AdminPushResult = { success: true } | { success: false; error: string };

async function guarded(action: (userId: string) => Promise<AdminPushResult>): Promise<AdminPushResult> {
  if (!getVapidConfig()) return { success: false, error: "Browser alerts aren't set up on this server yet." };
  try {
    const admin = await getCurrentAdminUser();
    return await action(admin.id);
  } catch (error) {
    console.error("[admin-push] action failed", (error as Error)?.name);
    return { success: false, error: "Something went wrong. Try again." };
  }
}

/** Saves this browser (also re-saved on each visit so the owner stays current). */
export async function saveAdminPushSubscriptionAction(input: unknown): Promise<AdminPushResult> {
  return guarded(async (userId) => {
    const parsed = pushSubscriptionInputSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "This browser sent an alert setup we can't use." };
    await saveAdminPushSubscription(userId, parsed.data, (await headers()).get("user-agent"));
    return { success: true };
  });
}

export async function removeAdminPushSubscriptionAction(endpoint: unknown): Promise<AdminPushResult> {
  return guarded(async (userId) => {
    const parsed = pushEndpointInputSchema.safeParse(endpoint);
    if (!parsed.success) return { success: false, error: "Invalid device." };
    await deleteAdminPushSubscription(userId, parsed.data);
    return { success: true };
  });
}

/** A test alert to the device that asks, if it is the admin's own. */
export async function sendAdminTestPushAction(endpoint: unknown): Promise<AdminPushResult> {
  return guarded(async (userId) => {
    const parsed = pushEndpointInputSchema.safeParse(endpoint);
    if (!parsed.success) return { success: false, error: "Invalid device." };
    const { sent } = await sendAdminTestPush(userId, parsed.data);
    return sent > 0
      ? { success: true }
      : { success: false, error: "The test alert couldn't be sent. Turn alerts off and on again." };
  });
}

/** The topics this device of the admin isn't alerted about. Null: they can't be read now. */
export async function getMutedTopicsAction(endpoint: unknown): Promise<AdminTopic[] | null> {
  const admin = await getCurrentAdminUser();
  const parsed = pushEndpointInputSchema.safeParse(endpoint);
  return parsed.success ? getMutedTopics(admin.id, parsed.data) : null;
}

export async function setMutedTopicsAction(endpoint: unknown, topics: unknown): Promise<AdminPushResult> {
  return guarded(async (userId) => {
    const device = pushEndpointInputSchema.safeParse(endpoint);
    const muted = parseMutedTopics(topics);
    if (!device.success || !muted) return { success: false, error: "Invalid device." };
    return (await setMutedTopics(userId, device.data, muted))
      ? { success: true }
      : { success: false, error: "This device isn't saved. Turn alerts off and on again." };
  });
}
