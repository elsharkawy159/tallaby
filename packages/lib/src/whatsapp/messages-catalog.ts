/** The generated WhatsApp messages catalog (see messages-catalog.types.ts). Pure data, safe anywhere. */
import catalogJson from "./messages-catalog.generated.json";
import type { WhatsAppCatalogData } from "./messages-catalog.types";

export const WHATSAPP_MESSAGES_CATALOG = catalogJson as WhatsAppCatalogData;

export type * from "./messages-catalog.types";
