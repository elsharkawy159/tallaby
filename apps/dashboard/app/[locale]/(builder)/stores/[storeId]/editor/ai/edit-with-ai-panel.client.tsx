"use client";

import Image from "next/image";
import { Eye, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { useStore } from "zustand";
import { AiChat, AiChatEscalateButton } from "@workspace/store-editor/ai-chat";
import type { EditorAssistantApi } from "@workspace/store-editor/editor.client";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { EditWithAiChat } from "./edit-with-ai-chat.lib";
import { CREDITS_HREF, ReplyExtra, SentAttachments, chatErrorKey, type TranslateOutcome } from "./edit-with-ai-messages.client";
import { ComposerExtras } from "./edit-with-ai-composer.client";
import { creditsTone } from "./edit-with-ai-page.lib";

/**
 * The "Edit with AI" chat (owner request 2026-11-26), the assistant panel of
 * the website editor's AI layout, on the shared streaming `<AiChat>` (ROADMAP
 * F-142x): the reply is written as it streams, with its step line, Stop (or
 * Esc) and Undo. The page adds photos and files (picked or dropped), the
 * section selected on the canvas, confirm cards and the AI credits left. The
 * top bar and the canvas are the editor's; every change goes through the
 * server, which checks the store again.
 */

export const SUGGESTIONS = ["hero", "faq", "product", "announcement", "import"] as const;
/** Suggestions that need a photo or a file: they open the file picker too. */
const ATTACH_SUGGESTIONS = new Set<(typeof SUGGESTIONS)[number]>(["hero", "product", "import"]);

export function EditWithAiPanel({
  api,
  apiRef,
  chat,
  storeId,
  credits,
  onTranslateSite,
}: {
  api: EditorAssistantApi;
  /** The chat reads the editor through this (the chat outlives a re-mount of the panel). */
  apiRef: RefObject<EditorAssistantApi | null>;
  chat: EditWithAiChat;
  storeId: string;
  /** AI credits left; null hides the chip (credits don't apply before the USD switch). */
  credits: number | null;
  /** The translate card's button (the editor's AI translation). */
  onTranslateSite?: () => Promise<TranslateOutcome>;
}) {
  const t = useTranslations("editWithAi");
  const tAgent = useTranslations("storeEditor.agent");
  const { attachments, waitingUploads } = useStore(chat.composer);
  const pending = useStore(chat.chat.store, (s) => s.pending);
  const hasMessages = useStore(chat.chat.store, (s) => s.messages.length > 0);
  const draftLength = useStore(chat.chat.store, (s) => s.draft.length);
  const [dragging, setDragging] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const { readOnly } = api;

  useEffect(() => {
    apiRef.current = api;
  });

  const focusInput = () => requestAnimationFrame(() => root.current?.querySelector("textarea")?.focus());

  const pick = (kind: (typeof SUGGESTIONS)[number]) => {
    chat.chat.setDraft(t(`suggestions.text.${kind}`));
    if (ATTACH_SUGGESTIONS.has(kind)) fileInput.current?.click();
    focusInput();
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (readOnly || pending) return;
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length) chat.addFiles(files);
  };

  const showBar = readOnly || api.compact || (hasMessages && !pending);

  return (
    <div
      ref={root}
      className="relative flex min-h-0 flex-1 flex-col bg-(--s-surface)"
      onDragOver={(event) => {
        if (readOnly || !event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-2 z-20 grid place-items-center rounded-[22px] border-2 border-dashed border-(--s-primary) bg-(--s-surface)/90 text-[14px] font-bold text-(--s-ink)">
          {t("composer.dropHere")}
        </div>
      )}
      {showBar && (
        <div className="mx-auto flex w-full max-w-[720px] shrink-0 flex-col gap-2 px-4 pt-3">
          {readOnly && (
            <p role="status" className="rounded-2xl bg-(--s-tint) px-3.5 py-2.5 text-[13px] text-(--s-muted)">
              {t("readOnly")}
            </p>
          )}
          {(api.compact || (hasMessages && !pending)) && (
            <div className="flex items-center justify-between gap-2">
              {api.compact ? (
                <button
                  type="button"
                  onClick={api.showCanvas}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-(--s-solid) px-4 text-[13px] font-bold text-(--s-solid-fg) shadow-(--s-shadow-bar)"
                >
                  <Eye className="size-4" aria-hidden />
                  {t("preview.open")}
                </button>
              ) : (
                <span />
              )}
              {hasMessages && !pending && (
                <button
                  type="button"
                  onClick={() => chat.clear()}
                  className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold text-(--s-subtle) hover:bg-(--s-hover) hover:text-(--s-ink)"
                >
                  <Trash2 className="size-3.5" aria-hidden />
                  {t("chat.clear")}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      <div className="mx-auto flex min-h-0 w-full max-w-[720px] flex-1 flex-col">
        <AiChat
          store={chat.chat}
          creditsHref={CREDITS_HREF}
          readOnly={readOnly}
          placeholder={api.mention ? tAgent("placeholderMention", { name: api.mention.label }) : t("composer.placeholder")}
          emptyState={<EmptyIntro onPick={pick} disabled={readOnly} />}
          errorText={(error) => t(`errors.${chatErrorKey(error)}`)}
          renderUserExtra={(extra) => <SentAttachments extra={extra} />}
          renderExtra={(view) => (
            <>
              <ReplyExtra view={view} storeId={storeId} onConfirm={(id) => void chat.confirm(id)} onCancel={(id) => void chat.cancel(id)} {...(onTranslateSite && { onTranslate: onTranslateSite })} />
              {view.escalate && <AiChatEscalateButton chat={chat.chat} view={view} points={view.escalate.points} />}
            </>
          )}
          composerSlot={
            <ComposerExtras
              draftLength={draftLength}
              onPickFiles={(files) => chat.addFiles(files)}
              onRemove={(id) => chat.removeAttachment(id)}
              attachments={attachments}
              pending={pending}
              waitingUploads={waitingUploads}
              fileRef={fileInput}
              mention={api.mention}
              onRemoveMention={api.clearMention}
              footer={credits === null ? null : <CreditsChip credits={credits} />}
            />
          }
        />
        {!readOnly && <p className="shrink-0 px-4 pb-3 text-center text-[11px] text-(--s-faint) max-[600px]:hidden">{t("composer.hint")}</p>}
      </div>
    </div>
  );
}

/** AI credits left, linking to the plan and credits page (a new tab, so the editor stays open). */
export function CreditsChip({ credits }: { credits: number }) {
  const t = useTranslations("editWithAi.credits");
  const tone = creditsTone(credits);
  const label = t("left", { count: credits });
  return (
    <Link
      href={CREDITS_HREF}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={tone === "empty" ? t("get") : label}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2 text-[12px] font-semibold tabular-nums transition-colors hover:bg-(--s-hover)",
        tone === "ok" && "text-(--s-subtle)",
        tone === "low" && "bg-accent-soft text-accent-ink",
        tone === "empty" && "bg-destructive-soft text-destructive",
      )}
    >
      <Sparkles className="size-3.5" aria-hidden />
      <span aria-hidden>{credits}</span>
      {tone === "empty" && <span className="max-[420px]:sr-only">{t("get")}</span>}
    </Link>
  );
}

function EmptyIntro({ onPick, disabled }: { onPick: (kind: (typeof SUGGESTIONS)[number]) => void; disabled: boolean }) {
  const t = useTranslations("editWithAi");
  return (
    <div className="flex flex-col items-center gap-4 px-2 pt-6 text-center">
      {/* Decorative (docs/dashboard-photos.md §4): the title carries the meaning. */}
      <Image src="/illustrations/features/add-ai.png" alt="" aria-hidden width={72} height={72} className="size-[72px] select-none" />
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[19px] leading-snug font-bold text-(--s-ink)">{t("empty.title")}</h2>
        <p className="text-[13.5px] leading-[1.8] text-pretty text-(--s-muted)">{t("empty.body")}</p>
      </div>
      <ul aria-label={t("suggestions.label")} className="flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((kind) => (
          <li key={kind}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(kind)}
              className="min-h-10 cursor-pointer rounded-full border border-(--s-line) bg-(--s-surface) px-3.5 text-[13px] text-(--s-muted) transition-colors hover:border-(--s-primary) hover:text-(--s-ink) disabled:cursor-default disabled:opacity-50"
            >
              {t(`suggestions.chip.${kind}`)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
