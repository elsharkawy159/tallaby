import {
  TEMPLATE_EXAMPLES,
  WHATSAPP_TEMPLATES,
  renderTemplatePreview,
  templateForEvent,
} from "@workspace/lib/whatsapp/templates";
import { CART_REMINDER_EVENT, type WhatsAppEvent, type WhatsAppLocale } from "@workspace/lib/whatsapp/events";

export type PreviewedEvent = WhatsAppEvent | typeof CART_REMINDER_EVENT;

/**
 * The seller's preview of one event's message (docs/whatsapp.md §5): the code
 * template, filled with the store's name and a sample order. `order_placed`
 * shows the version with the confirm and cancel buttons (a pending order), and
 * a cart reminder (F-158) its one message.
 */
export function whatsAppEventPreview(event: PreviewedEvent, locale: WhatsAppLocale, storeName: string): string {
  const template = event === CART_REMINDER_EVENT ? WHATSAPP_TEMPLATES.tallaby_cart_reminder : templateForEvent(event, "pending");
  const sample = TEMPLATE_EXAMPLES[locale];
  return renderTemplatePreview(template, locale, { ...sample, store_name: storeName.trim() || sample.store_name });
}
