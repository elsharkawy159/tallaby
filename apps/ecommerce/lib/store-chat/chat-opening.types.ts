import type { ChatTurn } from "@workspace/chat-agent/types";
import type { ChatContact } from "./store-chat.server";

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
};
