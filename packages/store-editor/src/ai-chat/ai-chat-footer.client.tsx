"use client";

import { useTranslations } from "next-intl";
import { Check, History, Undo2 } from "lucide-react";
import { AiFeedback } from "./ai-feedback.client";
import type { AiChatAssistantMessage, AiChatStore } from "./ai-chat.types";

/** Under a finished editor reply: "Done", the points it used, Undo or Go back, and "Did this help?". */
export function AiChatFooter<TView>({
  message,
  chat,
  newest,
}: {
  message: AiChatAssistantMessage<TView>;
  chat: Pick<AiChatStore<TView>, "canUndo" | "undo" | "canGoBack" | "goBack">;
  /** The newest message: only it can ask for a Like or Dislike. */
  newest: boolean;
}) {
  const t = useTranslations("storeEditor.aiChat");
  const canUndo = chat.canUndo(message);
  const canGoBack = !canUndo && chat.canGoBack(message);
  const credits = message.creditsUsed ?? 0;
  return (
    <>
      <div className="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-(--s-subtle)">
        <span className="inline-flex items-center gap-1">
          <Check className="size-3 text-emerald-600" aria-hidden />
          {t("done")}
        </span>
        {credits > 0 && <span>{t("credits", { count: credits })}</span>}
        {canUndo && (
          <button
            type="button"
            onClick={() => chat.undo(message)}
            aria-label={t("undoLabel")}
            className="ms-auto inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border border-(--s-line) px-2 text-xs font-semibold text-(--s-ink) transition-colors hover:border-(--s-primary) hover:text-(--s-primary) focus-visible:outline-2 focus-visible:outline-(--s-primary) max-lg:h-8"
          >
            <Undo2 className="size-3 rtl:-scale-x-100" aria-hidden />
            {t("undo")}
          </button>
        )}
        {canGoBack && (
          <button
            type="button"
            onClick={() => chat.goBack(message)}
            title={t("goBackHint")}
            className="ms-auto inline-flex min-h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-xs font-semibold text-(--s-subtle) transition-colors hover:bg-(--s-hover) hover:text-(--s-ink) focus-visible:outline-2 focus-visible:outline-(--s-primary) max-lg:min-h-8"
          >
            <History className="size-3" aria-hidden />
            {t("goBack")}
          </button>
        )}
      </div>
      {newest && message.feedbackId && <AiFeedback messageId={message.feedbackId} />}
    </>
  );
}
