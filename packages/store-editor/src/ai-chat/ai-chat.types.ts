import type { AiChatConfig as SharedConfig } from "@workspace/ai-chat-ui";

/** The shared chat's types (`@workspace/ai-chat-ui`), under their old path. */
export * from "@workspace/ai-chat-ui/types";

/** The shared config, with the editor's own limits as defaults (`createAiChatStore`). */
export type AiChatConfig<TView> = Omit<SharedConfig<TView>, "maxMessage" | "historyTurns" | "maxHistoryText" | "asksFeedback"> &
  Partial<Pick<SharedConfig<TView>, "maxMessage" | "historyTurns">>;
