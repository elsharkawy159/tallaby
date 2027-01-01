import type { ChatTurn } from "@workspace/chat-agent/types";
import type { ComponentType, MouseEventHandler, ReactNode } from "react";

export type ChatContact = { whatsapp: string | null; phone: string | null; address: string | null };

type Word =
  | "title" | "isAi" | "welcome" | "notice" | "canBeWrong" | "messages" | "you" | "assistant" | "input" | "placeholder" | "send" | "stop" | "working" | "stopped" | "retry"
  | "questions" | "latest" | "failed" | "later" | "off" | "closed" | "closedNoContact" | "whatsapp" | "myOrders" | "comma" | "before" | "inStock" | "preorder" | "soldOut"
  | "viewProduct" | "priceOnSite" | "pricedOn" | "deliveryTo" | "free" | "days" | "daysRange" | "freeOver" | "estimate" | "credit";

/** The chat's words in one language. They come with the opened chat, so a store's pages never carry them. */
export type ChatTexts = Record<Word, string> & { ready: Record<"greeting" | "thanks" | "contact" | "human" | "order_status" | "unclear" | "noContact", string> };

/** What the chat gets when a shopper opens it. */
export type ChatOpening = {
  /** Empty: the page's own words. */
  name: string;
  welcome: string;
  buttons: { id: string; question: string }[];
  contact: ChatContact | null;
  turns: ChatTurn[];
  /** No AI replies left this month or today. */
  closed: boolean;
  credit: boolean;
  texts: ChatTexts;
};

/** What each app draws its own way. */
export type ChatParts = {
  Link: ComponentType<{ href: string; className: string; onClick: MouseEventHandler; children: ReactNode }>;
  Photo: ComponentType<{ src: string }>;
  Price: ComponentType<{ value: number; currency: string | null }>;
  /** The shopper's orders page. Null: the site has none we know. */
  ordersPath: string | null;
};
