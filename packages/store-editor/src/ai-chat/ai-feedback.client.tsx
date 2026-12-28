"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ThumbsDown, ThumbsUp } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { isAiReplyRated, markAiReplyRated, sendAiFeedback, type AiFeedbackValue } from "../lib/ai-feedback.lib";

/** How long the thanks stay before the row goes. */
const THANKS_MS = 2_500;

const BUTTON =
  "grid size-7 cursor-pointer place-items-center rounded-lg text-(--s-subtle) transition-colors hover:bg-(--s-hover) hover:text-(--s-ink) focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--s-primary) disabled:cursor-default disabled:opacity-50 max-lg:size-10";

/**
 * "Did this help?" with Like and Dislike under an AI reply (ROADMAP F-187).
 * Render it only for a reply `claimAiFeedback` picked: one tap, a short
 * thanks, then it is gone for good.
 */
export function AiFeedback({
  messageId,
  send = sendAiFeedback,
  className,
}: {
  messageId: string;
  /** Saves the rating; false when it couldn't be saved (default: `/api/ai/feedback`). */
  send?: (messageId: string, value: AiFeedbackValue) => Promise<boolean>;
  className?: string;
}) {
  const t = useTranslations("storeEditor.aiChat.feedback");
  const [state, setState] = useState<"ask" | "sending" | "thanks" | "gone">(() => (isAiReplyRated(messageId) ? "gone" : "ask"));

  useEffect(() => {
    if (state !== "thanks") return;
    const timer = setTimeout(() => setState("gone"), THANKS_MS);
    return () => clearTimeout(timer);
  }, [state]);

  if (state === "gone") return null;

  const rate = async (value: AiFeedbackValue) => {
    setState("sending");
    const saved = await send(messageId, value);
    if (saved) markAiReplyRated(messageId);
    setState(saved ? "thanks" : "ask");
  };

  return (
    <div className={cn("flex min-h-7 items-center gap-0.5 text-xs text-(--s-subtle) animate-in fade-in-0 duration-300 motion-reduce:animate-none", className)}>
      {state === "thanks" ? (
        <span role="status" className="inline-flex items-center gap-1">
          <Check className="size-3.5 text-(--s-primary)" aria-hidden />
          {t("thanks")}
        </span>
      ) : (
        <div role="group" aria-label={t("question")} className="flex items-center gap-0.5">
          <span className="me-1">{t("question")}</span>
          <button type="button" disabled={state === "sending"} onClick={() => void rate(1)} aria-label={t("like")} title={t("like")} className={BUTTON}>
            <ThumbsUp className="size-3.5" aria-hidden />
          </button>
          <button type="button" disabled={state === "sending"} onClick={() => void rate(-1)} aria-label={t("dislike")} title={t("dislike")} className={BUTTON}>
            <ThumbsDown className="size-3.5" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
