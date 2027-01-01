import type { KnowledgeEntry } from "@workspace/chat-agent/knowledge";
import type { ChatSettings } from "@workspace/chat-agent/settings";

export type ChatErrorKey = "readOnly" | "notFound" | "rateLimited" | "invalid" | "limit" | "tooManyButtons" | "image" | "generic";
export type ChatResult<T = null> = { success: true; data: T } | { success: false; error: ChatErrorKey };

export type ChatOption = { id: string; title: string };

/** The account's plan and replies: for the owner only (F-09d, a staff member never sees the owner's plan). */
export type ChatPlan = { used: number; limit: number; left: number; resetsAt: string | null; defaultDailyCap: number; answersMax: number; canHideCredit: boolean };

export type TallabyChatProps = {
  storeId: string;
  readOnly: boolean;
  /** Installed and not paused: what the one switch shows. */
  on: boolean;
  settings: ChatSettings;
  brandColor: string;
  /** The store has a phone or WhatsApp number to send shoppers to. */
  hasContact: boolean;
  hiddenProducts: ChatOption[];
  categories: { id: string; name: string }[];
  answers: KnowledgeEntry[];
  plan: ChatPlan | null;
  days: { day: string; replies: number }[];
  /** Null for a staff member who can't see customers: no Conversations tab. */
  unanswered: number | null;
};
