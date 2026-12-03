"use server";

import { z } from "zod";
import { logServerError } from "@workspace/db/log";
import {
  getStoreOrderEmails,
  ORDER_EMAILS_APP,
  ORDER_MESSAGE_APPS,
  setOrderEmailConfirmation,
  turnOffStatusPack,
  turnOnStatusPack,
  WHATSAPP_APP,
  type OrderMessageApp,
  type OrderMessageSettings,
} from "@workspace/lib/order-messages/server";
import { getStoreWhatsAppOverview, setStoreWhatsAppConfirmation } from "@workspace/lib/whatsapp/store/server";
import { requireStore } from "@/lib/auth/require-seller.server";
import { afterAppChange, appsAccessError, appsSaveLimiter } from "../../apps-action.lib";

/**
 * Store › Apps › WhatsApp and Email customer order notifications (ROADMAP.md
 * F-127): the free confirmation and the paid status pack of one app. The store
 * is explicit and re-checked with `requireStore` (rule 5). The price comes from
 * the app's manifest, never from the client; turning the pack on charges
 * nothing by itself.
 */

/** Error keys live under `orderMessages.errors`. */
export type OrderMessagesErrorKey = "notAvailable" | "notInstalled" | "walletNotUsd" | "notFound" | "readOnly" | "rateLimited" | "generic";
export type OrderMessagesResult = { success: true; data: OrderMessageSettings } | { success: false; error: OrderMessagesErrorKey };

const inputSchema = z.strictObject({
  app: z.enum(ORDER_MESSAGE_APPS),
  change: z.enum(["confirmation", "statuses"]),
  on: z.boolean(),
});

async function read(app: OrderMessageApp, sellerId: string, storeId: string): Promise<OrderMessageSettings> {
  return app === WHATSAPP_APP ? (await getStoreWhatsAppOverview(sellerId, storeId)).store : getStoreOrderEmails(sellerId, storeId);
}

export async function saveOrderMessages(storeId: string, input: unknown): Promise<OrderMessagesResult> {
  try {
    const parsed = inputSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "generic" };
    const { app, change, on } = parsed.data;
    const { seller, store } = await requireStore(String(storeId), { forWrite: true });
    if (!appsSaveLimiter.check(`apps:${seller.sellerId}`)) return { success: false, error: "rateLimited" };

    const current = await read(app, seller.sellerId, store.id);
    if (!current.enabled) return { success: false, error: "notInstalled" };

    if (change === "confirmation") {
      if (app === ORDER_EMAILS_APP) await setOrderEmailConfirmation(seller.sellerId, store.id, on);
      else if (!(await setStoreWhatsAppConfirmation(seller.sellerId, store.id, on)).success) return { success: false, error: "notAvailable" };
    } else if (on) {
      const result = await turnOnStatusPack({ sellerId: seller.sellerId, storeId: store.id, app, actorId: seller.userId });
      if (!result.success) return { success: false, error: result.error === "not_live" || result.error === "wallet_not_usd" ? "walletNotUsd" : "notAvailable" };
    } else {
      await turnOffStatusPack({ sellerId: seller.sellerId, storeId: store.id, app });
    }

    await afterAppChange(seller.sellerId, store.id, app);
    return { success: true, data: { ...current, [change]: on } };
  } catch (error) {
    const denied = appsAccessError(error);
    if (denied && !denied.success) return { success: false, error: denied.error === "readOnly" ? "readOnly" : "notFound" };
    logServerError("integration", "order messages save failed", { storeId: String(storeId) }, error);
    return { success: false, error: "generic" };
  }
}
