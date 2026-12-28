import type { StoreHealth } from "@workspace/lib/stores/health";
import { MATE_LIMITS, type MateErrorCode, type MateHistoryItem, type MateLink } from "@/lib/mate/mate.dto";

/**
 * Tallaby Mate's conversation in the panel (docs/plans/tallaby-mate.md §2):
 * the messages, what is kept in sessionStorage, and the history sent with the
 * next question. Pure, except the storage helpers, which never throw.
 */

export type MateChatMessage =
  | { id: string; role: "user"; text: string }
  | {
      id: string;
      role: "mate";
      /** Markdown, shown through mate-markdown.lib.ts only. */
      text: string;
      links: MateLink[];
      /** The logged question, for 👍/👎; null for ready answers and unlogged questions. */
      questionId: string | null;
      needsHuman: boolean;
      /** The seller asked to reach our team: the WhatsApp button shows under the reply. */
      showWhatsApp?: boolean;
      health?: StoreHealth;
      /** This answer asks "Did this help?" (F-187): some answers only, once. Not kept after a reload. */
      asksFeedback?: boolean;
    }
  /** A failed question: the copy comes from `mate.panel.errors.<code>`. */
  | { id: string; role: "error"; code: MateErrorCode | "network"; question: string };

export const MATE_CHAT_STORAGE_KEY = "tallaby:mate:chat:v1";
/** Messages kept in the tab. Older ones are dropped. */
export const MATE_CHAT_MAX_MESSAGES = 40;

export function newMateMessageId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * The last turns for `history`, oldest first, inside the server's limits:
 * at most 6 items, each cut to 600 characters, 3,000 in all. Errors are left out.
 */
export function mateHistory(messages: readonly MateChatMessage[]): MateHistoryItem[] {
  const items: MateHistoryItem[] = [];
  let total = 0;
  for (let index = messages.length - 1; index >= 0 && items.length < MATE_LIMITS.maxHistoryItems; index--) {
    const message = messages[index]!;
    if (message.role === "error") continue;
    const text = message.text.trim().slice(0, MATE_LIMITS.maxHistoryItemLength);
    if (!text) continue;
    if (total + text.length > MATE_LIMITS.maxHistoryTotalLength) break;
    total += text.length;
    items.unshift({ role: message.role, text });
  }
  return items;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STORE_IN_PATH = /^\/(?:(?:ar|en)\/)?stores\/([^/?#]+)/;

/**
 * The store a question is about: the one in the address (/stores/<id>/…),
 * else the store selected in the sidebar. The server checks it belongs to the
 * seller; a non-uuid is never sent.
 */
export function mateStoreId(pathname: string, selectedStoreId: string | null): string | null {
  const fromPath = STORE_IN_PATH.exec(pathname)?.[1];
  const candidate = fromPath && UUID.test(fromPath) ? fromPath : selectedStoreId;
  return candidate && UUID.test(candidate) ? candidate.toLowerCase() : null;
}

/** The last question the seller asked, for the WhatsApp message. */
export function lastMateQuestion(messages: readonly MateChatMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]!;
    if (message.role === "user") return message.text;
    if (message.role === "error") return message.question;
  }
  return "";
}

function isMessage(value: unknown): value is MateChatMessage {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== "string") return false;
  if (item.role === "user") return typeof item.text === "string";
  if (item.role === "mate") return typeof item.text === "string" && Array.isArray(item.links);
  if (item.role === "error") return typeof item.code === "string" && typeof item.question === "string";
  return false;
}

/** Keeps the newest messages, never starting on an answer without its question. */
export function capMateMessages(messages: readonly MateChatMessage[]): MateChatMessage[] {
  const kept = messages.slice(-MATE_CHAT_MAX_MESSAGES);
  while (kept.length && kept[0]!.role !== "user") kept.shift();
  return kept;
}

export function loadMateChat(storage: Pick<Storage, "getItem"> | null | undefined): MateChatMessage[] {
  try {
    const raw = storage?.getItem(MATE_CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? capMateMessages(parsed.filter(isMessage)) : [];
  } catch {
    return [];
  }
}

export function saveMateChat(storage: Pick<Storage, "setItem" | "removeItem"> | null | undefined, messages: readonly MateChatMessage[]): void {
  try {
    if (!storage) return;
    if (!messages.length) storage.removeItem(MATE_CHAT_STORAGE_KEY);
    else storage.setItem(MATE_CHAT_STORAGE_KEY, JSON.stringify(capMateMessages(messages).map(({ asksFeedback: _asks, ...message }: MateChatMessage & { asksFeedback?: boolean }) => message)));
  } catch {
    // Private mode or a full quota: the chat just isn't kept.
  }
}

/** Show the character counter from here on. */
export const MATE_COUNTER_FROM = MATE_LIMITS.maxMessageLength - 100;
