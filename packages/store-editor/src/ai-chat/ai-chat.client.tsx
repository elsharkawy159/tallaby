"use client";

import { useCallback, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDown } from "lucide-react";
import { useStore } from "zustand";
import { cn } from "@workspace/ui/lib/utils";
import { PanelScroll } from "../shell/panel-scroll";
import { AiChatComposer } from "./ai-chat-composer.client";
import { AiChatMessageView } from "./ai-chat-message.client";
import { activeAiSuggestions } from "./ai-chat.store";
import type { AiChatMessage, AiChatStore } from "./ai-chat.types";

/** How close to the bottom (px) still counts as "following" the newest message. */
const STICK_PX = 48;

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
 * The shared streaming AI chat of the website editor (ROADMAP F-142x): the
 * reply is written as it streams, with a step line, Stop (or Esc), "Done",
 * credits used and Undo, and follow-up suggestions. It fills its parent (a
 * flex column), follows the newest message until the seller scrolls up, and
 * takes its direction from the locale. The host re-renders it when its undo
 * stack changes, so Undo shows only while it still applies.
 */
export function AiChat<TView>({
  store: chat,
  renderExtra,
  renderUserExtra,
  composerSlot,
  emptyState,
  suggestions,
  creditsHref,
  readOnly = false,
  errorText,
  retryable,
  placeholder,
  className,
}: AiChatProps<TView>): ReactElement {
  const t = useTranslations("storeEditor.aiChat");
  const locale = useLocale();
  const { messages, draft, pending } = useStore(chat.store);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);
  const [away, setAway] = useState(false);

  const followUps = activeAiSuggestions({ messages, pending });
  const last = messages.at(-1);
  const streamed = last?.role === "assistant" ? `${last.text.length}:${last.step ?? ""}` : "";

  // Follow the newest message (and the streamed text) while the seller is at the bottom.
  useLayoutEffect(() => {
    const el = list.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages.length, streamed, pending, followUps.length]);

  const onScroll = useCallback(() => {
    const el = list.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= STICK_PX;
    stick.current = atBottom;
    setAway(!atBottom);
  }, []);

  const toBottom = () => {
    const el = list.current;
    if (!el) return;
    stick.current = true;
    setAway(false);
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  };

  const send = (text?: string) => {
    stick.current = true;
    setAway(false);
    void chat.send(text);
    input.current?.focus();
  };
  const stop = () => {
    chat.stop();
    input.current?.focus();
  };
  const retry = () => {
    stick.current = true;
    setAway(false);
    chat.retry();
    // The button goes with its message: the keyboard goes back to the box.
    input.current?.focus();
  };
  const pick = (text: string) => {
    chat.setDraft(text);
    input.current?.focus();
  };

  return (
    <div
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={cn("flex min-h-0 flex-1 flex-col", className)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && pending) {
          event.stopPropagation();
          stop();
        }
      }}
    >
      <div className="relative flex min-h-0 flex-1 flex-col">
        <PanelScroll ref={list} onScroll={onScroll} className="overscroll-contain px-3 py-3">
          {messages.length === 0 ? (
            (emptyState ?? <AiChatEmpty suggestions={suggestions ?? []} onPick={pick} disabled={readOnly} />)
          ) : (
            <ol role="log" aria-live="polite" aria-relevant="additions" aria-label={t("messagesLabel")} className="flex flex-col gap-4">
              {messages.map((message) => (
                <AiChatMessageView
                  // A finished reply is a new entry, so screen readers announce it once (never each delta).
                  key={messageKey(message)}
                  message={message}
                  chat={chat}
                  renderExtra={renderExtra}
                  renderUserExtra={renderUserExtra}
                  creditsHref={creditsHref}
                  errorText={errorText}
                  newest={message === last}
                  {...(!readOnly && retryable && { retryable, onRetry: retry })}
                />
              ))}
            </ol>
          )}
          {followUps.length > 0 && !readOnly && <SuggestionChips items={followUps} onPick={(text) => send(text)} className="mt-3" />}
        </PanelScroll>
        {away && messages.length > 0 && (
          <button
            type="button"
            onClick={toBottom}
            aria-label={t("jumpToLatest")}
            title={t("jumpToLatest")}
            className="absolute bottom-2 left-1/2 grid size-8 -translate-x-1/2 cursor-pointer place-items-center rounded-full border border-(--s-line) bg-(--s-surface) text-(--s-muted) shadow-sm animate-in fade-in-0 duration-200 hover:text-(--s-ink) motion-reduce:animate-none"
          >
            <ArrowDown className="size-4" aria-hidden />
          </button>
        )}
      </div>
      {!readOnly && (
        <div className="shrink-0 px-2.5 pt-1 pb-[calc(0.625rem+env(safe-area-inset-bottom))] lg:pb-2.5">
          <AiChatComposer
            value={draft}
            onChange={chat.setDraft}
            onSend={() => send()}
            onStop={stop}
            pending={pending}
            maxLength={chat.maxMessage}
            inputRef={input}
            placeholder={placeholder}
            slot={composerSlot}
          />
        </div>
      )}
    </div>
  );
}

const messageKey = <TView,>(message: AiChatMessage<TView>) => (message.role === "assistant" && message.status !== "streaming" ? `${message.id}:${message.status}` : message.id);

function AiChatEmpty({ suggestions, onPick, disabled }: { suggestions: string[]; onPick: (text: string) => void; disabled: boolean }) {
  const t = useTranslations("storeEditor.aiChat");
  return (
    <div className="flex flex-col gap-2 px-0.5 pt-1">
      <p className="text-[13px] font-semibold text-(--s-ink)">{t("emptyTitle")}</p>
      {suggestions.length > 0 && !disabled && <SuggestionChips items={suggestions} onPick={onPick} />}
    </div>
  );
}

function SuggestionChips({ items, onPick, className }: { items: string[]; onPick: (text: string) => void; className?: string }) {
  const t = useTranslations("storeEditor.aiChat");
  return (
    <ul aria-label={t("suggestionsLabel")} className={cn("flex flex-wrap gap-1.5", className)}>
      {items.map((text) => (
        <li key={text} className="animate-in fade-in-0 duration-300 motion-reduce:animate-none">
          <button
            type="button"
            onClick={() => onPick(text)}
            className="cursor-pointer rounded-full border border-(--s-line) bg-(--s-surface) px-3 py-1 text-start text-xs text-(--s-muted) transition-colors hover:border-(--s-primary) hover:text-(--s-ink) focus-visible:outline-2 focus-visible:outline-(--s-primary) max-lg:py-1.5"
          >
            {text}
          </button>
        </li>
      ))}
    </ul>
  );
}
