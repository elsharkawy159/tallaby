"use server";

import { z } from "zod";
import { logServerError } from "@workspace/db/log";
import { CART_REMINDER_APPS, CART_REMINDER_CHANNELS } from "@workspace/lib/cart-reminders";
import { saveCartReminderSettings } from "@workspace/lib/cart-reminders/server";
import { requireStore } from "@/lib/auth/require-seller.server";
import { afterAppChange, appsAccessError, appsSaveLimiter } from "../../apps-action.lib";

/** Error keys live under `cartReminders.errors`. */
export type CartRemindersErrorKey = "invalid" | "notFound" | "readOnly" | "rateLimited" | "generic";
export type CartRemindersResult = { success: true } | { success: false; error: CartRemindersErrorKey };

/**
 * Store › Apps › Cart reminders (ROADMAP.md F-158): when one app's reminders go
 * out and its limits. The store is explicit and re-checked with `requireStore`,
 * owner only (rule 5). Saving charges nothing, and it doesn't install the app: a
 * seller may set the limits first.
 */
export async function saveCartReminders(storeId: string, channel: string, settings: unknown): Promise<CartRemindersResult> {
  try {
    const parsedChannel = z.enum(CART_REMINDER_CHANNELS).safeParse(channel);
    if (!parsedChannel.success) return { success: false, error: "generic" };
    const { seller, store } = await requireStore(String(storeId), { forWrite: true });
    if (!appsSaveLimiter.check(`apps:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    if (!(await saveCartReminderSettings(seller.sellerId, store.id, parsedChannel.data, settings))) return { success: false, error: "invalid" };
    await afterAppChange(seller.sellerId, store.id, CART_REMINDER_APPS[parsedChannel.data]);
    return { success: true };
  } catch (error) {
    const denied = appsAccessError(error);
    if (denied && !denied.success) return { success: false, error: denied.error === "readOnly" ? "readOnly" : "notFound" };
    logServerError("integration", "cart reminder settings save failed", { storeId: String(storeId) }, error);
    return { success: false, error: "generic" };
  }
}
