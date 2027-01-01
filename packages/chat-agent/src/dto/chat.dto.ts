import { z } from "zod";
import type { DeliveryFact, ProductFact } from "../connectors/store-connector.types";

export const MESSAGE_MAX_CHARS = 1000;

export const chatInputSchema = z.object({
  text: z.string().trim().min(1).max(MESSAGE_MAX_CHARS),
  /** The page's language: product names and cards. The answer follows the shopper's own language. */
  locale: z.enum(["ar", "en"]),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(2000) })).max(20).default([]),
  /** Products the last answer showed, for "is it in blue?". Read again, for this store only. */
  recentProductIds: z.array(z.uuid()).max(8).default([]),
});
export type ChatInput = z.infer<typeof chatInputSchema>;

/** What the model writes. Prices, stock and totals aren't in it: code draws them. */
export const chatOutputSchema = z.object({
  text: z.string().describe("The answer, one to three short sentences"),
  products: z.array(z.string()).max(4).describe("Codes of the products to show, such as p1"),
  topic: z.enum(["products", "delivery", "returns", "payment", "contact", "unknown", "off_topic"]),
  needsHuman: z.boolean().describe("True when the store's team has to answer"),
});
export type ChatOutput = z.infer<typeof chatOutputSchema>;

/** Answers the app has words for in its own messages, so they need no AI. */
export type ReadyCode = "greeting" | "thanks" | "contact" | "order_status" | "human" | "unclear";

export type ChatAnswer =
  | { kind: "ready"; code: ReadyCode }
  | {
      kind: "ai";
      text: string;
      topic: ChatOutput["topic"];
      /** Drawn as cards, from the database. */
      products: ProductFact[];
      delivery: DeliveryFact | null;
      /** Show the store's WhatsApp. */
      handoff: boolean;
      /** Why the model's own words were replaced by ours. For the log only. */
      refused?: string;
    };
