"use client";

import { useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";
import { useStore } from "zustand";
import type { AiChatStore } from "./ai-chat.types";

/**
 * "Try with the stronger AI" (ROADMAP F-142i): a host renders it in
 * `renderExtra` when the server offered it (`view.escalate`). It shows only
 * under the newest reply while no turn runs, with its price, and resends the
 * last message with `{ escalate: true }` (the host's transport sends it).
 */
export function AiChatEscalateButton<TView>({ chat, view, points }: { chat: Pick<AiChatStore<TView>, "store" | "resend">; view: TView; points: number }) {
  const t = useTranslations("storeEditor.aiChat");
  const newest = useStore(chat.store, (s) => {
    if (s.pending) return false;
    const last = s.messages.at(-1);
    return last?.role === "assistant" && last.status === "done" && last.view === view;
  });
  if (!newest || !Number.isInteger(points) || points <= 0) return null;
  return (
    <button
      type="button"
      onClick={() => chat.resend({ escalate: true })}
      className="inline-flex h-7 w-fit cursor-pointer items-center gap-1.5 rounded-full border border-(--s-line) px-3 text-xs font-semibold text-(--s-ink) transition-colors hover:border-(--s-primary) hover:text-(--s-primary) focus-visible:outline-2 focus-visible:outline-(--s-primary) max-lg:h-9"
    >
      <Sparkles className="size-3.5" aria-hidden />
      {t("escalate", { points })}
    </button>
  );
}
