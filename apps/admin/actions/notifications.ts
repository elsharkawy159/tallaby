"use server";

import {
  countAdminToday,
  listAdminNotifications,
  markAdminNotificationsRead,
} from "@workspace/lib/notifications/server";
import { parseNotificationIds } from "@workspace/lib/notifications";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";

/** What every open tab shows: the newest notifications, the unread count and today's numbers for the menu. */
export async function getAdminNotificationFeed() {
  await getCurrentAdminUser();
  const [feed, today] = await Promise.all([listAdminNotifications(), countAdminToday()]);
  return { ...feed, today };
}

/**
 * Marks notifications read for the whole admin team. `ids` omitted marks all
 * of them; otherwise it must be a list of notification UUIDs.
 */
export async function markAdminNotificationsReadAction(ids?: unknown) {
  const admin = await getCurrentAdminUser();
  if (ids === undefined) {
    await markAdminNotificationsRead(admin.id);
    return { ok: true as const };
  }
  const parsed = parseNotificationIds(ids);
  if (!parsed) return { ok: false as const };
  await markAdminNotificationsRead(admin.id, parsed);
  return { ok: true as const };
}
