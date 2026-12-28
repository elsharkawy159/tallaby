/**
 * The state of `<AiChat>` (ROADMAP F-142x), outside React: a zustand vanilla
 * store plus the turn flow, so every case is unit-tested with a fake
 * transport. One turn at a time. Every event of a turn is checked against a
 * turn number that Stop, Clear and each new turn bump, so a late event or
 * result of an older turn is dropped (as `createEditWithAiChat`'s turnSeq).
 *
 * While streaming, the assistant bubble grows with each `reply_delta`; a
 * `fixing` step clears it (the retry streams its reply again from the start);
 * the `result` always replaces it with the final reply that `onResult`
 * returns. A stream that ends without a result or error ends the turn with a
 * "generic" error and keeps the seller's message.
 */
import { createStore } from "zustand/vanilla";
import { AGENT_MAX_HISTORY, AGENT_MAX_HISTORY_TEXT, AGENT_MAX_MESSAGE } from "../lib/editor-agent.lib";
import { claimAiFeedback } from "../lib/ai-feedback.lib";
import {
  AI_STEP_KEYS,
  type AiChatAssistantMessage,
  type AiChatConfig,
  type AiChatHistoryEntry,
  type AiChatMessage,
  type AiChatResult,
  type AiChatState,
  type AiChatStore,
  type AiStepKey,
} from "./ai-chat.types";

/** The most messages kept (and stored). */
export const AI_CHAT_MAX_MESSAGES = 50;

const STEP_KEYS = new Set<string>(AI_STEP_KEYS);
const isRecord = (value: unknown): value is Record<string, unknown> => value != null && typeof value === "object" && !Array.isArray(value);

/** Suggestions as short plain strings, at most 3. */
export function cleanAiSuggestions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0 && item.length <= 80).slice(0, 3);
}

/** The history a turn sends: finished user and assistant texts, newest `turns` entries, each capped. */
export function aiChatHistory<TView>(messages: readonly AiChatMessage<TView>[], turns: number): AiChatHistoryEntry[] {
  const entries: AiChatHistoryEntry[] = [];
  for (const m of messages) {
    if (m.role === "user" || (m.role === "assistant" && m.status === "done")) {
      if (m.text.trim()) entries.push({ role: m.role, text: m.text.slice(0, AGENT_MAX_HISTORY_TEXT) });
    }
  }
  return turns > 0 ? entries.slice(-turns) : [];
}

/** The follow-ups to show: the newest message's, while it is a finished reply and no turn runs. */
export function activeAiSuggestions<TView>(state: Pick<AiChatState<TView>, "messages" | "pending">): string[] {
  const last = state.messages.at(-1);
  return !state.pending && last?.role === "assistant" && last.status === "done" ? cleanAiSuggestions(last.suggestions) : [];
}

/** Reads a stored chat back; malformed and unfinished messages are dropped. */
export function restoreAiChat<TView>(raw: string | null, maxMessage: number): { messages: AiChatMessage<TView>[]; draft: string } {
  const empty = { messages: [], draft: "" };
  if (!raw) return empty;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.messages)) return empty;
    const messages = (parsed.messages as unknown[]).filter((m): m is AiChatMessage<TView> => {
      if (!isRecord(m) || typeof m.id !== "string") return false;
      if (m.role === "user") return typeof m.text === "string";
      if (m.role === "assistant") return typeof m.text === "string" && (m.status === "done" || m.status === "stopped");
      if (m.role === "error") return typeof m.error === "string";
      return m.role === "notice" && m.notice === "stopped";
    });
    return { messages: messages.slice(-AI_CHAT_MAX_MESSAGES), draft: typeof parsed.draft === "string" ? parsed.draft.slice(0, maxMessage) : "" };
  } catch {
    return empty;
  }
}

/** The newest seller message, as a turn with no extra. */
function lastUserTurn<TView>(messages: readonly AiChatMessage<TView>[]): { message: string; extra: unknown } | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (m?.role === "user" && m.text.trim()) return { message: m.text, extra: undefined };
  }
  return null;
}

/** The extra of a resent turn: the last turn's, with `extra`'s fields on top (objects), else `extra` when given. */
function mergeExtra(base: unknown, extra: unknown): unknown {
  if (extra === undefined) return base;
  if (isRecord(base) && isRecord(extra)) return { ...base, ...extra };
  return extra;
}

function defaultStorage(): Pick<Storage, "getItem" | "setItem"> | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function createAiChatStore<TView>(config: AiChatConfig<TView>): AiChatStore<TView> {
  const maxMessage = config.maxMessage ?? AGENT_MAX_MESSAGE;
  const historyTurns = config.historyTurns ?? AGENT_MAX_HISTORY;
  let ids = 0;
  const makeId = config.makeId ?? (() => `ai${Date.now().toString(36)}${(++ids).toString(36)}`);
  const storage = config.persistKey ? (config.storage === undefined ? defaultStorage() : config.storage) : null;

  const restored = (() => {
    if (!storage || !config.persistKey) return { messages: [], draft: "" };
    try {
      return restoreAiChat<TView>(storage.getItem(config.persistKey), maxMessage);
    } catch {
      return { messages: [], draft: "" };
    }
  })();

  const store = createStore<AiChatState<TView>>()(() => ({ messages: restored.messages, draft: restored.draft, pending: false }));

  // Persist finished messages (undo markers stay in memory) and the draft.
  if (storage && config.persistKey) {
    const key = config.persistKey;
    store.subscribe((state, prev) => {
      if (state.messages === prev.messages && state.draft === prev.draft) return;
      const messages = state.messages
        .filter((m) => m.role !== "assistant" || m.status !== "streaming")
        .slice(-AI_CHAT_MAX_MESSAGES)
        .map((m) => {
          if (m.role !== "assistant") return m;
          const { undoMarker: _marker, feedbackId: _feedback, ...rest } = m;
          return rest;
        });
      try {
        storage.setItem(key, JSON.stringify({ messages, draft: state.draft }));
      } catch {
        // Full or blocked storage: the chat still works, it just isn't kept.
      }
    });
  }

  /** Bumped by each turn, Stop and Clear: events of an older number are ignored. */
  let turnSeq = 0;
  let controller: AbortController | null = null;
  /** The turn whose result arrived: its view is being applied, so Stop can no longer undo it. */
  let resultSeq = 0;
  /** The last turn sent, with the extra it went with (after `beforeTurn`), for `resend`. In memory only. */
  let lastTurn: { message: string; extra: unknown; userId: string } | null = null;

  const push = (...messages: AiChatMessage<TView>[]) =>
    store.setState((s) => ({ messages: [...s.messages, ...messages].slice(-AI_CHAT_MAX_MESSAGES) }));

  const patchAssistant = (id: string, update: (m: AiChatAssistantMessage<TView>) => AiChatAssistantMessage<TView>) =>
    store.setState((s) => ({ messages: s.messages.map((m) => (m.id === id && m.role === "assistant" ? update(m) : m)) }));

  const without = (id: string) => store.getState().messages.filter((m) => m.id !== id);

  /** Ends the turn with an error in place of its bubble. */
  const fail = (bubbleId: string, error: string) => {
    store.setState({ messages: [...without(bubbleId), { id: makeId(), role: "error" as const, error }].slice(-AI_CHAT_MAX_MESSAGES), pending: false });
  };

  /** The partial reply stays (marked stopped); an empty bubble goes; the "Stopped" notice follows. */
  const markStopped = () => {
    const messages = store
      .getState()
      .messages.flatMap((m): AiChatMessage<TView>[] =>
        m.role === "assistant" && m.status === "streaming" ? (m.text.trim() ? [{ ...m, status: "stopped", step: null }] : []) : [m],
      );
    store.setState({ messages: [...messages, { id: makeId(), role: "notice" as const, notice: "stopped" as const }].slice(-AI_CHAT_MAX_MESSAGES), pending: false });
  };

  async function send(text?: string, extra?: unknown): Promise<void> {
    const state = store.getState();
    const message = (text ?? state.draft).trim().slice(0, maxMessage);
    if (state.pending || !message) return;

    const seq = ++turnSeq;
    const abort = new AbortController();
    controller = abort;
    const history = aiChatHistory(state.messages, historyTurns);
    const bubbleId = makeId();
    const userId = makeId();
    /** What the seller's message keeps of an extra (nothing without `userExtra`). */
    const kept = (value: unknown) => (config.userExtra && value !== undefined ? config.userExtra(value) : undefined);
    const firstKept = kept(extra);
    // A tapped suggestion or a repeated turn never takes the message being typed with it.
    const ownDraft = text === undefined || message === state.draft.trim();
    store.setState({ pending: true, ...(ownDraft && { draft: "" }) });
    // Kept from the start, so a turn that fails before it is sent can be tried again too.
    lastTurn = { message, extra, userId };
    push(
      { id: userId, role: "user", text: message, ...(firstKept !== undefined && { extra: firstKept }) },
      { id: bubbleId, role: "assistant", text: "", status: "streaming", step: null },
    );
    const current = () => seq === turnSeq;

    let turnExtra = extra;
    if (config.beforeTurn) {
      try {
        const next = await config.beforeTurn({ message, ...(extra !== undefined && { extra }) });
        if (next && typeof next === "object" && "extra" in next) turnExtra = next.extra;
      } catch (error) {
        if (current()) fail(bubbleId, typeof error === "string" && error ? error : "generic");
        return;
      }
      if (!current()) return;
      if (turnExtra !== extra) {
        // The message shows what is actually sent.
        const nextKept = kept(turnExtra);
        store.setState((s) => ({
          messages: s.messages.map((m) => {
            if (m.id !== userId || m.role !== "user") return m;
            const { extra: _old, ...rest } = m;
            return nextKept === undefined ? rest : { ...rest, extra: nextKept };
          }),
        }));
      }
    }

    let settled = false;
    let applying: Promise<void> | null = null;

    const finish = (result: AiChatResult<TView>, view: TView) => {
      const asks = claimAiFeedback(result.messageId);
      patchAssistant(bubbleId, (m) => ({
        ...m,
        status: "done",
        step: null,
        text: typeof result.text === "string" ? result.text : "",
        view,
        ...(typeof result.creditsUsed === "number" && { creditsUsed: result.creditsUsed }),
        ...(result.undoMarker !== undefined && result.undoMarker !== null && { undoMarker: result.undoMarker }),
        suggestions: cleanAiSuggestions(result.suggestions),
        ...(asks && { feedbackId: result.messageId }),
      }));
      store.setState({ pending: false });
    };

    lastTurn = { message, extra: turnExtra, userId };
    try {
      await config.transport(
        { message, history, ...(turnExtra !== undefined && { extra: turnExtra }) },
        {
          onStep(key) {
            if (settled || !current() || !STEP_KEYS.has(key)) return;
            const step = key as AiStepKey;
            // A fix retries the reply from its start.
            patchAssistant(bubbleId, (m) => ({ ...m, step, ...(step === "fixing" && { text: "" }) }));
          },
          onDelta(delta) {
            if (settled || !current() || !delta) return;
            patchAssistant(bubbleId, (m) => ({ ...m, text: m.text + delta }));
          },
          onResult(view) {
            if (settled || !current()) return;
            settled = true;
            resultSeq = seq;
            applying = (async () => {
              let result: AiChatResult<TView>;
              try {
                result = await config.onResult(view);
              } catch {
                if (current()) fail(bubbleId, "generic");
                return;
              }
              if (current()) finish(result, view);
            })();
          },
          onError(error) {
            if (settled || !current()) return;
            settled = true;
            // The server stopped the turn (nothing applied, points back): the "Stopped" notice, not an error.
            if (error === "stopped") return markStopped();
            fail(bubbleId, error || "generic");
          },
        },
        abort.signal,
      );
    } catch {
      // A throwing transport: handled below like a cut stream.
    }
    if (applying) await applying;
    if (controller === abort) controller = null;
    // The stream ended (or broke) without a result or an error.
    if (!settled && current()) fail(bubbleId, "generic");
  }

  /** The failed turn behind the newest message, or null: what "Try again" sends. */
  const failedTurn = (): { message: string; extra: unknown; keep: AiChatMessage<TView>[] } | null => {
    const { messages, pending } = store.getState();
    const last = messages.at(-1);
    const user = messages.at(-2);
    if (pending || last?.role !== "error" || user?.role !== "user") return null;
    const known = lastTurn?.userId === user.id ? lastTurn : null;
    // Read back from storage: its attachments are gone, so sending it without them would be another request.
    if (!known && user.extra !== undefined) return null;
    return { message: user.text, extra: known?.extra, keep: messages.slice(0, -2) };
  };

  return {
    store,
    send,
    canRetry: (message) => message.role === "error" && store.getState().messages.at(-1)?.id === message.id && failedTurn() !== null,
    retry() {
      const turn = failedTurn();
      if (!turn) return;
      store.setState({ messages: turn.keep });
      void send(turn.message, turn.extra);
    },
    maxMessage,
    resend(extra) {
      if (store.getState().pending) return;
      // A chat read back from storage has no turn in memory: its last message, with only the given extra.
      const last = lastTurn ?? lastUserTurn(store.getState().messages);
      if (!last) return;
      void send(last.message, mergeExtra(last.extra, extra));
    },
    stop() {
      // Too late once the result is being applied: the change is happening, and its reply (with Undo) follows.
      if (!store.getState().pending || resultSeq === turnSeq) return;
      turnSeq += 1;
      controller?.abort();
      controller = null;
      markStopped();
    },
    clear() {
      turnSeq += 1;
      controller?.abort();
      controller = null;
      lastTurn = null;
      store.setState({ messages: [], draft: "", pending: false });
    },
    setDraft(draft) {
      store.setState({ draft: draft.slice(0, maxMessage) });
    },
    canUndo(message) {
      return message.role === "assistant" && message.undoMarker !== undefined && Boolean(config.canUndo?.(message.undoMarker));
    },
    undo(message) {
      if (message.role === "assistant" && message.undoMarker !== undefined && config.canUndo?.(message.undoMarker)) config.undo?.(message.undoMarker);
    },
    canGoBack(message) {
      return message.role === "assistant" && message.undoMarker !== undefined && Boolean(config.canGoBack?.(message.undoMarker));
    },
    goBack(message) {
      if (message.role === "assistant" && message.undoMarker !== undefined && config.canGoBack?.(message.undoMarker)) config.goBack?.(message.undoMarker);
    },
  };
}
