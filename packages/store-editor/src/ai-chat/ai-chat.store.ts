import { chatHistory, createChatStore } from "@workspace/ai-chat-ui";
import { claimAiFeedback } from "../lib/ai-feedback.lib";
import { AGENT_MAX_HISTORY, AGENT_MAX_HISTORY_TEXT, AGENT_MAX_MESSAGE } from "../lib/editor-agent.lib";
import type { AiChatConfig, AiChatHistoryEntry, AiChatMessage, AiChatStore } from "./ai-chat.types";

/** The shared chat's state (`@workspace/ai-chat-ui`) with the editor's limits and its "Did this help?". */
export { AI_CHAT_MAX_MESSAGES, activeAiSuggestions, cleanAiSuggestions, restoreAiChat } from "@workspace/ai-chat-ui";

export const aiChatHistory = <TView,>(messages: readonly AiChatMessage<TView>[], turns: number): AiChatHistoryEntry[] =>
  chatHistory(messages, turns, AGENT_MAX_HISTORY_TEXT);

export function createAiChatStore<TView>(config: AiChatConfig<TView>): AiChatStore<TView> {
  return createChatStore({
    ...config,
    maxMessage: config.maxMessage ?? AGENT_MAX_MESSAGE,
    historyTurns: config.historyTurns ?? AGENT_MAX_HISTORY,
    maxHistoryText: AGENT_MAX_HISTORY_TEXT,
    asksFeedback: (messageId) => claimAiFeedback(messageId),
  });
}
