/**
 * Types of the shared chat. Each product plugs in a transport (how a turn
 * reaches the server), `onResult` (applies the turn's view and says what the
 * reply shows) and its own render slots.
 */
import type { StoreApi } from "zustand/vanilla";
import type { AiStreamHandlers } from "./stream.lib";

/** The step lines a turn shows while it works (the SSE `step` event keys). */
export const AI_STEP_KEYS = ["reading", "routing", "writing", "checking", "fixing", "proposing"] as const;
export type AiStepKey = (typeof AI_STEP_KEYS)[number];

export type AiChatHistoryEntry = { role: "user" | "assistant"; text: string };

export type AiChatTurnInput = { message: string; history: AiChatHistoryEntry[]; extra?: unknown };

/** Runs one turn: calls exactly one of `onResult` / `onError` (or neither, when the stream is cut), and resolves when done. */
export type AiChatTransport<TView> = (input: AiChatTurnInput, handlers: AiStreamHandlers<TView>, signal: AbortSignal) => Promise<void>;

/** What a finished reply shows, returned by the page's `onResult`. */
export type AiChatResult<TView> = {
  /** The full reply (always replaces the streamed text). */
  text: string;
  /** The page's undo step for this turn (kept in memory only). */
  undoMarker?: unknown;
  creditsUsed?: number;
  /** Follow-up requests to tap, shown under the newest reply. */
  suggestions?: string[];
  /** The reply's row in the host's AI message log: the reply may then ask for a Like or Dislike. */
  messageId?: string;
};

export type AiChatConfig<TView> = {
  transport: AiChatTransport<TView>;
  /** Applies a view (ops, cards…) and returns what the message shows; may be async. */
  onResult: (view: TView) => Promise<AiChatResult<TView>> | AiChatResult<TView>;
  /** Whether a reply's change can still be undone (e.g. it is still the editor's newest undo step). */
  canUndo?: (marker: unknown) => boolean;
  undo?: (marker: unknown) => void;
  /** Whether a reply's change is an older step the page can still go back to (never the newest: that is `canUndo`). */
  canGoBack?: (marker: unknown) => boolean;
  /** Undoes every step down to and including that one. */
  goBack?: (marker: unknown) => void;
  /**
   * Runs before each turn (e.g. saves the editor's pending edits). A rejection
   * ends the turn with an error: a thrown string is used as the error key,
   * anything else is "generic". It gets the turn's message and extra, and may
   * return `{ extra }` to send the turn with that extra instead.
   */
  beforeTurn?: (turn: { message: string; extra?: unknown }) => Promise<void | { extra: unknown }>;
  /**
   * What the seller's message keeps of the turn's extra (the one sent to the
   * transport, after `beforeTurn`), to show under its text with
   * `<AiChat renderUserExtra>`. It is stored with the chat, so keep it small
   * and JSON (names, thumbnail URLs). Undefined keeps nothing (the default).
   */
  userExtra?: (extra: unknown) => unknown;
  /** History entries sent with a turn. */
  historyTurns: number;
  /** The longest text of one history entry. */
  maxHistoryText: number;
  /** Keeps the chat (messages and draft) in sessionStorage under this key. */
  persistKey?: string;
  /** The storage for `persistKey` (default `window.sessionStorage`); for tests. */
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  /** The longest message. */
  maxMessage: number;
  /** Decides whether a finished reply asks "Did this help?". Without it none does. */
  asksFeedback?: (messageId: string | undefined) => boolean;
  makeId?: () => string;
};

export type AiChatUserMessage = {
  id: string;
  role: "user";
  text: string;
  /** What `userExtra` kept of the turn's extra (e.g. attachment names), shown with `renderUserExtra`; persisted. */
  extra?: unknown;
};

export type AiChatAssistantMessage<TView> = {
  id: string;
  role: "assistant";
  /** The streamed text while `streaming`, the final reply when `done`, the partial text when `stopped`. */
  text: string;
  status: "streaming" | "done" | "stopped";
  /** The step line while streaming. */
  step: AiStepKey | null;
  view?: TView;
  creditsUsed?: number;
  /** Not persisted. */
  undoMarker?: unknown;
  suggestions?: string[];
  /** Set when this reply asks "Did this help?" (its log row). Not persisted, so it never asks again after a reload. */
  feedbackId?: string;
};

export type AiChatMessage<TView> =
  | AiChatUserMessage
  | AiChatAssistantMessage<TView>
  | { id: string; role: "error"; error: string }
  | { id: string; role: "notice"; notice: "stopped" };

export type AiChatState<TView> = {
  messages: AiChatMessage<TView>[];
  draft: string;
  /** A turn is running. */
  pending: boolean;
};

export type AiChatStore<TView> = {
  store: StoreApi<AiChatState<TView>>;
  /** Sends `text` (or the draft); `extra` goes to the transport as is. Ignored while a turn runs. */
  send(text?: string, extra?: unknown): Promise<void>;
  /**
   * Sends the last seller message again, as a new turn, with `extra`'s fields
   * merged over the extra that turn went with (e.g. `{ escalate: true }` for
   * "Try with the stronger AI"). Ignored while a turn runs or with no message.
   * The host builds the turn's context (page, selection) when it is sent, so a
   * resend after a reload restored from storage goes with the current page and
   * selection, not the original ones (the original extra isn't stored).
   */
  resend(extra?: unknown): void;
  /**
   * Whether the failed turn `message` (an error) can be sent again as it was: it is the newest message, and the turn
   * is still in memory (after a reload only a message without attachments is).
   */
  canRetry(message: AiChatMessage<TView>): boolean;
  /** Sends the failed turn again, with its extra; its error and seller message are replaced, never repeated. The draft stays. */
  retry(): void;
  /** Stops the running turn: aborts the transport and ignores anything late. */
  stop(): void;
  /** Empties the chat (and its stored copy). */
  clear(): void;
  setDraft(draft: string): void;
  canUndo(message: AiChatMessage<TView>): boolean;
  undo(message: AiChatMessage<TView>): void;
  canGoBack(message: AiChatMessage<TView>): boolean;
  goBack(message: AiChatMessage<TView>): void;
  readonly maxMessage: number;
};
