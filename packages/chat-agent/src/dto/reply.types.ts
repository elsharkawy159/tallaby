import type { DeliveryFact, ProductFact } from "../connectors/store-connector.types";
import type { ReadyCode } from "./chat.dto";

/** What the shopper's page gets. Types only, so the page never loads server code. */

export type ProductCard = Pick<ProductFact, "id" | "title" | "price" | "priceFrom" | "listPrice" | "currency" | "pricedOn" | "available" | "preorder" | "image" | "path"> & {
  /** The options that can be bought now, the first few. */
  options: string[];
};

export type ChatReply =
  /** The page has the words for it, and the store's contact details. */
  | { kind: "ready"; code: ReadyCode }
  /** The seller's own answer, word for word. */
  | { kind: "saved"; text: string }
  | { kind: "ai"; text: string; products: ProductCard[]; delivery: DeliveryFact | null; handoff: boolean }
  /** No AI replies left this month or today: ready questions and the store's WhatsApp still work. */
  | { kind: "closed" }
  /** Too many messages from this shopper or network. */
  | { kind: "later" }
  /** Sending the same message again is safe, and never counted twice. */
  | { kind: "failed" };

/** One question with its answer. */
export type ChatTurn = { turnId: string; question: string; reply: ChatReply };

export type { FileRow } from "../sites/import-products.server";
