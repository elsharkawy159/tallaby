/**
 * The shape of messages-catalog.generated.json: every WhatsApp message Tallaby
 * sends or pre-fills, with a rendered sample per language. Written by
 * `pnpm --filter @workspace/lib whatsapp:catalog` (scripts/whatsapp-catalog.lib.ts)
 * next to docs/whatsapp-messages.md; read by the internal preview page
 * (apps/ecommerce `/whatsapp-messages`).
 */
export type WhatsAppCatalogLocale = "ar" | "en";

/** `automated_template`: approved template; `automated_reply`: free reply in the 24 h window; `manual`: a wa.me link. */
export type WhatsAppCatalogGroup = "automated_template" | "automated_reply" | "manual";

export interface WhatsAppCatalogButton {
  kind: "url" | "quick_reply";
  label: string;
  url?: string;
}

/** What the recipient sees: WhatsApp markdown intact (*bold*, _italic_, ~strike~, line breaks). */
export interface WhatsAppCatalogText {
  text: string;
  buttons: WhatsAppCatalogButton[];
}

export interface WhatsAppCatalogVariant {
  /** Null when the message has one form only. */
  label: string | null;
  ar?: WhatsAppCatalogText;
  en?: WhatsAppCatalogText;
}

export interface WhatsAppCatalogMessage {
  id: string;
  title: string;
  group: WhatsAppCatalogGroup;
  /** Who writes the message (Tallaby for automated ones). */
  from: string;
  /** Who receives it. */
  recipient: string;
  /** "from → recipient", or Tallaby's business name for automated ones. */
  sender: string;
  trigger: string;
  cost: string;
  /** Repo-relative file of the message's source. */
  source: string;
  note?: string;
  variants: WhatsAppCatalogVariant[];
  /** Source code shown instead of a sample when the generator can't run the builder. */
  excerpt?: string;
}

export interface WhatsAppCatalogData {
  generatedBy: string;
  messages: WhatsAppCatalogMessage[];
}
