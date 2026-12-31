import { z } from "zod";
import { MESSAGE_MAX_CHARS } from "./chat.dto";

/** What the shopper's page sends. Anything else in the body, such as a store id, is dropped. */
export const shopperMessageSchema = z.union([
  z.object({ turnId: z.uuid(), locale: z.enum(["ar", "en"]), text: z.string().trim().min(1).max(MESSAGE_MAX_CHARS) }),
  /** A tap on one of the seller's question buttons. */
  z.object({ turnId: z.uuid(), locale: z.enum(["ar", "en"]), buttonId: z.uuid() }),
]);
export type ShopperMessage = z.infer<typeof shopperMessageSchema>;
