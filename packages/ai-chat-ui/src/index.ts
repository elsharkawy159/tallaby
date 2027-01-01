/** The chat screens every AI product shares. A product passes its texts (`ChatLabels`), its transport and its own slots. */
export { ChatView, type ChatViewProps } from "./chat.client";
export { ChatComposer } from "./composer.client";
export type { ChatLabels } from "./labels.types";
export { composerKeyAction, type ComposerKey } from "./composer-key.lib";
export { AI_CHAT_MAX_MESSAGES, activeAiSuggestions, chatHistory, cleanAiSuggestions, createChatStore, restoreAiChat } from "./chat.store";
export * from "./chat.types";
export { streamAiTurn, type AiStreamHandlers } from "./stream.lib";
export { useMediaQuery } from "./use-media-query.client";
