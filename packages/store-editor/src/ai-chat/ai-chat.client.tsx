"use client";

import type { ReactElement, ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChatView, type ChatLabels } from "@workspace/ai-chat-ui";
import { AiChatFooter } from "./ai-chat-footer.client";
import type { AiChatStore } from "./ai-chat.types";

/** Error keys with their own text in `storeEditor.aiChat.errors`; anything else is the generic text. */
const ERROR_KEYS = new Set([
  "aiNoCredits",
  "aiDailyLimit",
  "rateLimited",
  "aiUnavailable",
  "aiFailed",
  "readOnly",
  "invalidInput",
  "invalidContent",
  "notFound",
  "draftChanged",
  "generic",
]);

export const aiChatErrorKey = (error: string) => (ERROR_KEYS.has(error) ? error : "generic");

export type AiChatProps<TView> = {
  store: AiChatStore<TView>;
  /** What a finished reply applied (the change lines, cards…), under its text. */
  renderExtra?: (view: TView) => ReactNode;
  /** Under the seller's message text: what the config's `userExtra` kept of the turn (e.g. its attachments). */
  renderUserExtra?: (extra: unknown) => ReactNode;
  /** Beside the send button (a credits chip, an attach button…). */
  composerSlot?: ReactNode;
  /** Shown while the chat is empty; by default a title and the `suggestions`. */
  emptyState?: ReactNode;
  /** Starting points for an empty chat (tapping one puts it in the box). */
  suggestions?: string[];
  /** Where "Get more credits" goes. */
  creditsHref: string;
  /** Shows the conversation without the message box. */
  readOnly?: boolean;
  /** A page's own text for its own error keys; null falls back to the shared texts. */
  errorText?: (error: string) => ReactNode | null;
  /** Opt-in: which error keys show "Try again" (the same turn, with its attachments). None by default. */
  retryable?: (error: string) => boolean;
  placeholder?: string;
  className?: string;
};

/**
 * The website editor's chat (ROADMAP F-142x): the shared chat with the
 * editor's texts, points, Undo and "Did this help?". The host re-renders it
 * when its undo stack changes, so Undo shows only while it still applies.
 */
export function AiChat<TView>({ store, creditsHref, errorText, ...view }: AiChatProps<TView>): ReactElement {
  const t = useTranslations("storeEditor.aiChat");
  const locale = useLocale();
  const labels: ChatLabels = {
    messages: t("messagesLabel"),
    you: t("you"),
    assistant: t("assistant"),
    input: t("inputLabel"),
    placeholder: t("placeholder"),
    hintKeys: t("hintKeys"),
    send: t("send"),
    stop: t("stop"),
    stopHint: t("stopHint"),
    working: t("working"),
    stopped: t("stopped"),
    retry: t("retry"),
    suggestions: t("suggestionsLabel"),
    jumpToLatest: t("jumpToLatest"),
    emptyTitle: t("emptyTitle"),
    step: (key) => t(`steps.${key}`),
    error: (key) => (
      <>
        {errorText?.(key) ?? t(`errors.${aiChatErrorKey(key)}`)}
        {key === "aiNoCredits" && (
          <>
            {" "}
            <a href={creditsHref} target="_blank" rel="noopener noreferrer" className="font-semibold underline-offset-2 hover:underline">
              {t("getCredits")}
            </a>
          </>
        )}
      </>
    ),
  };
  return (
    <ChatView
      {...view}
      store={store}
      labels={labels}
      dir={locale === "ar" ? "rtl" : "ltr"}
      renderFooter={(message, { newest }) => <AiChatFooter message={message} chat={store} newest={newest} />}
    />
  );
}
