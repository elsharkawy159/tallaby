"use client";

import type { ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import type { AiChatAssistantMessage, AiChatMessage, AiChatStore } from "./chat.types";
import type { ChatLabels } from "./labels.types";

/** New messages slide in softly; nothing moves with reduced motion. */
const ENTER = "animate-in fade-in-0 slide-in-from-bottom-1 duration-300 ease-out motion-reduce:animate-none";

export type ChatMessageProps<TView> = {
  message: AiChatMessage<TView>;
  chat: Pick<AiChatStore<TView>, "canRetry">;
  labels: ChatLabels;
  renderExtra?: (view: TView) => ReactNode;
  /** Under the person's message text, when the message kept an extra. */
  renderUserExtra?: (extra: unknown) => ReactNode;
  /** Under a finished reply (never a stopped one): its own actions. */
  renderFooter?: (message: AiChatAssistantMessage<TView>, state: { newest: boolean }) => ReactNode;
  /** With `onRetry`: the error keys that offer "Try again". */
  retryable?: (error: string) => boolean;
  onRetry?: () => void;
  newest?: boolean;
};

export function ChatMessageView<TView>({ message, chat, labels, renderExtra, renderUserExtra, renderFooter, retryable, onRetry, newest = false }: ChatMessageProps<TView>) {
  if (message.role === "user") {
    const extra = message.extra !== undefined && renderUserExtra ? renderUserExtra(message.extra) : null;
    return (
      <li className={cn("max-w-[86%] self-end rounded-2xl rounded-ee-md bg-primary px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words text-primary-foreground", ENTER)}>
        <span className="sr-only">{labels.you}: </span>
        {message.text}
        {extra && <div className="mt-1.5 whitespace-normal">{extra}</div>}
      </li>
    );
  }

  if (message.role === "notice") {
    return <li className={cn("self-start text-xs text-(--s-subtle)", ENTER)}>{labels.stopped}</li>;
  }

  if (message.role === "error") {
    return (
      <li role="alert" className={cn("max-w-[92%] self-start rounded-2xl rounded-es-md bg-destructive-soft px-3.5 py-2 text-[13px] leading-relaxed text-destructive", ENTER)}>
        {labels.error(message.error)}
        {onRetry && retryable?.(message.error) && chat.canRetry(message) && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-destructive/40 bg-(--s-surface) px-3 text-xs font-semibold text-destructive transition-colors hover:border-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destructive max-lg:min-h-10"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            {labels.retry}
          </button>
        )}
      </li>
    );
  }

  return message.status === "streaming" ? <StreamingReply message={message} labels={labels} /> : <FinishedReply message={message} labels={labels} renderExtra={renderExtra} footer={renderFooter} newest={newest} />;
}

/**
 * The reply while it is written: the text grows with a caret, and the step
 * line pulses under it. Hidden from screen readers until it is finished (the
 * finished reply is announced once, as a new entry of the log).
 */
function StreamingReply<TView>({ message, labels }: { message: AiChatAssistantMessage<TView>; labels: ChatLabels }) {
  const step = message.step ? labels.step(message.step) : labels.working;
  return (
    <li className={cn("flex max-w-[92%] flex-col gap-1.5 self-start text-sm leading-relaxed text-(--s-ink)", ENTER)} aria-busy>
      <span className="sr-only">{labels.working}</span>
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
  labels,
  renderExtra,
  footer,
  newest,
}: {
  message: AiChatAssistantMessage<TView>;
  labels: ChatLabels;
  renderExtra?: (view: TView) => ReactNode;
  footer: ChatMessageProps<TView>["renderFooter"];
  newest: boolean;
}) {
  const stopped = message.status === "stopped";
  const extra = !stopped && message.view !== undefined && renderExtra ? renderExtra(message.view) : null;
  return (
    <li className={cn("flex max-w-[92%] flex-col gap-2 self-start text-sm leading-relaxed text-(--s-ink)", stopped && "text-(--s-muted)")}>
      <span className="sr-only">{labels.assistant}: </span>
      {message.text && <p className="whitespace-pre-wrap break-words">{message.text}</p>}
      {extra}
      {!stopped && footer?.(message, { newest })}
    </li>
  );
}
