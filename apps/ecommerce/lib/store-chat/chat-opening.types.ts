import type { ChatTurn } from "@workspace/chat-agent/types";
import type arMessages from "@/messages/ar.json";
import type { ChatContact } from "./store-chat.server";

/** `storeChat` of the language files. It comes with the opened chat, so store pages never carry it. */
export type ChatTexts = (typeof arMessages)["storeChat"];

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
