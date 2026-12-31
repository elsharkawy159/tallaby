import type { AiFeature } from "@workspace/agent/core";
import { checkAnswer } from "./answer/check-answer.lib";
import type { StoreConnector } from "./connectors/store-connector.types";
import { chatOutputSchema, type ChatAnswer, type ChatInput, type ChatOutput } from "./dto/chat.dto";
import { findFacts, type ChatFacts } from "./facts/find-facts";
import { sortMessage } from "./facts/sort-message.lib";
import { CHAT_RULES, chatPrompt, type ChatTone } from "./prompt/chat-prompt.lib";

export type ChatFeature = AiFeature<ChatInput, ChatFacts, ChatOutput, ChatAnswer>;

/** Tallaby Chat as the core runs it, for the connector's one store. */
export function createChatFeature(connector: StoreConnector, options: { tone?: ChatTone; showsProducts?: boolean } = {}): ChatFeature {
  return {
    id: "store_chat",
    system: CHAT_RULES,
    output: chatOutputSchema,
    // Reply prices and the 100-question test are for Gemini.
    choice: "gemini",
    limits: { maxPromptChars: 14_000, maxOutputTokens: 400, budgetMs: 20_000 },
    ready: (input) => {
      const code = sortMessage(input.text);
      return code ? { kind: "ready", code } : null;
    },
    facts: (input) => findFacts(connector, input, options.showsProducts),
    prompt: (input, facts) => chatPrompt(input, facts, options.tone),
    check: checkAnswer,
  };
}
