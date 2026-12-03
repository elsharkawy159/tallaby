import { db, eq, storeWhatsappSettings, whatsappSettings } from "@workspace/db";
import { effectiveStoreWhatsApp } from "./order-message.lib";

/**
 * Whether a store (from the request host) sends the order confirmation on
 * WhatsApp, for the line under the phone at checkout (ROADMAP.md F-127,
 * docs/whatsapp.md D4). On by default for every store; there is no checkbox.
 * Server-only, never cached (rule 8). A read error is "no", so checkout never
 * breaks on it.
 */
export async function sendsWhatsAppConfirmation(storeId: string): Promise<boolean> {
  try {
    const [row] = await db
      .select({
        enabled: whatsappSettings.enabled,
        storesDefaultOn: whatsappSettings.storesDefaultOn,
        globalEvents: whatsappSettings.eventsEnabled,
        storeEnabled: storeWhatsappSettings.enabled,
        storeEvents: storeWhatsappSettings.events,
      })
      .from(whatsappSettings)
      .leftJoin(storeWhatsappSettings, eq(storeWhatsappSettings.storeId, storeId))
      .where(eq(whatsappSettings.id, 1))
      .limit(1);
    if (!row?.enabled || !row.globalEvents?.includes("order_placed")) return false;
    const own = row.storeEnabled === null ? null : { enabled: row.storeEnabled, events: row.storeEvents ?? [] };
    const store = effectiveStoreWhatsApp(own, row, false);
    return store.enabled && store.events.includes("order_placed");
  } catch {
    return false;
  }
}
