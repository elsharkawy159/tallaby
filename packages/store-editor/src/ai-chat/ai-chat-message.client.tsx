"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Check, Undo2 } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import type { AiChatAssistantMessage, AiChatMessage, AiChatStore } from "./ai-chat.types";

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

/** New messages slide in softly; nothing moves with reduced motion. */
const ENTER = "animate-in fade-in-0 slide-in-from-bottom-1 duration-300 ease-out motion-reduce:animate-none";

export type AiChatMessageProps<TView> = {
  message: AiChatMessage<TView>;
  chat: Pick<AiChatStore<TView>, "canUndo" | "undo">;
  renderExtra?: (view: TView) => ReactNode;
  /** Under the seller's message text, when the message kept an extra. */
  renderUserExtra?: (extra: unknown) => ReactNode;
  creditsHref: string;
  /** A page's own text for its own error keys; null falls back to the shared texts. */
  errorText?: (error: string) => ReactNode | null;
};

export function AiChatMessageView<TView>({ message, chat, renderExtra, renderUserExtra, creditsHref, errorText }: AiChatMessageProps<TView>) {
  const t = useTranslations("storeEditor.aiChat");

  if (message.role === "user") {
    const extra = message.extra !== undefined && renderUserExtra ? renderUserExtra(message.extra) : null;
    return (
      <li className={cn("max-w-[86%] self-end rounded-2xl rounded-ee-md bg-primary px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words text-primary-foreground", ENTER)}>
        <span className="sr-only">{t("you")}: </span>
        {message.text}
        {extra && <div className="mt-1.5 whitespace-normal">{extra}</div>}
      </li>
    );
  }

  if (message.role === "notice") {
    return <li className={cn("self-start text-xs text-(--s-subtle)", ENTER)}>{t("stopped")}</li>;
  }

  if (message.role === "error") {
    return (
      <li role="alert" className={cn("max-w-[92%] self-start rounded-2xl rounded-es-md bg-destructive-soft px-3.5 py-2 text-[13px] leading-relaxed text-destructive", ENTER)}>
        {errorText?.(message.error) ?? t(`errors.${aiChatErrorKey(message.error)}`)}
        {message.error === "aiNoCredits" && (
          <>
            {" "}
            <a href={creditsHref} target="_blank" rel="noopener noreferrer" className="font-semibold underline-offset-2 hover:underline">
              {t("getCredits")}
            </a>
          </>
        )}
      </li>
    );
  }

  return message.status === "streaming" ? <StreamingReply message={message} /> : <FinishedReply message={message} chat={chat} renderExtra={renderExtra} />;
}

/**
 * The reply while it is written: the text grows with a caret, and the step
 * line pulses under it. Hidden from screen readers until it is finished (the
 * finished reply is announced once, as a new entry of the log).
 */
function StreamingReply<TView>({ message }: { message: AiChatAssistantMessage<TView> }) {
  const t = useTranslations("storeEditor.aiChat");
  const step = message.step ? t(`steps.${message.step}`) : t("working");
  return (
    <li className={cn("flex max-w-[92%] flex-col gap-1.5 self-start text-sm leading-relaxed text-(--s-ink)", ENTER)} aria-busy>
      <span className="sr-only">{t("working")}</span>
      {message.text && (
        <p aria-hidden className="whitespace-pre-wrap break-words">
          {message.text}
          <span className="ms-0.5 inline-block h-[1.05em] w-[2px] translate-y-[0.15em] animate-pulse rounded-full bg-(--s-primary) motion-reduce:animate-none" />
        </p>
      )}
      <p aria-hidden className="flex items-center gap-2 text-xs text-(--s-muted)">
        <span className="relative grid size-2 place-items-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-(--s-primary) opacity-40 motion-reduce:hidden" />
          <span className="size-1.5 rounded-full bg-(--s-primary)" />
        </span>
        <span key={message.step ?? "working"} className="animate-in fade-in-0 duration-300 motion-reduce:animate-none">
          {step}
        </span>
      </p>
    </li>
  );
}

function FinishedReply<TView>({
  message,
  chat,
  renderExtra,
}: {
  message: AiChatAssistantMessage<TView>;
  chat: AiChatMessageProps<TView>["chat"];
  renderExtra?: (view: TView) => ReactNode;
}) {
  const t = useTranslations("storeEditor.aiChat");
  const stopped = message.status === "stopped";
  const canUndo = !stopped && chat.canUndo(message);
  const credits = message.creditsUsed ?? 0;
  const extra = !stopped && message.view !== undefined && renderExtra ? renderExtra(message.view) : null;
  return (
    <li className={cn("flex max-w-[92%] flex-col gap-2 self-start text-sm leading-relaxed text-(--s-ink)", stopped && "text-(--s-muted)")}>
      <span className="sr-only">{t("assistant")}: </span>
      {message.text && <p className="whitespace-pre-wrap break-words">{message.text}</p>}
      {extra}
      {!stopped && (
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
        </div>
      )}
    </li>
  );
}
