"use server";

import { logServerError } from "@workspace/db/log";
import { listStoreWhatsAppMessages, type StoreWhatsAppMessagesPage } from "@workspace/lib/whatsapp/store/server";
import { requireStore } from "@/lib/auth/require-seller.server";
import { appsAccessError } from "../../apps-action.lib";
import { whatsAppMessagesQuerySchema, type WhatsAppAppResult } from "./whatsapp.dto";

/**
 * Store › Apps › WhatsApp (ROADMAP.md F-109, docs/whatsapp.md §5): the message
 * history. The switches are saved by `../order-messages/order-messages.server`.
 * The store is explicit and re-checked with `requireStore` (rule 5); the lib
 * filters every query by seller and store again. Nothing here is cached (rule 8).
 */

function failure(error: unknown, what: string, storeId: unknown): WhatsAppAppResult<never> {
  const denied = appsAccessError(error);
  if (denied && !denied.success) return { success: false, error: "notFound" };
  logServerError("integration", `whatsapp ${what} failed`, { storeId: String(storeId) }, error);
  return { success: false, error: "generic" };
}

/** One page of the store's message history (50 rows), with optional status and event filters. */
export async function loadWhatsAppMessages(storeId: string, query: unknown): Promise<WhatsAppAppResult<StoreWhatsAppMessagesPage>> {
  try {
    const parsed = whatsAppMessagesQuerySchema.safeParse(query);
    if (!parsed.success) return { success: false, error: "invalid" };
    const { seller, store } = await requireStore(String(storeId));
    const page = await listStoreWhatsAppMessages(seller.sellerId, store.id, parsed.data);
    return { success: true, data: page };
  } catch (error) {
    return failure(error, "history", storeId);
  }
}
