"use client";

import { Eye, ImageIcon, Megaphone, MessageCircleQuestion, Palette, Sparkles, Star, Trash2, Type, Wand2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type DragEvent, type RefObject } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useStore } from "zustand";
import { AiChat, AiChatEscalateButton } from "@workspace/store-editor/ai-chat";
import type { EditorAssistantApi } from "@workspace/store-editor/editor.client";
import { getPathname, Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { sellerPhotoHost } from "../ai-photos.client";
import { canRetryError, pastedFiles, type EditWithAiChat } from "./edit-with-ai-chat.lib";
import { CREDITS_HREF, ReplyExtra, SentAttachments, chatErrorKey, type TranslateOutcome } from "./edit-with-ai-messages.client";
import { ComposerExtras } from "./edit-with-ai-composer.client";
import { creditsTone, ideasFor, PHOTO_IDEAS, type Idea } from "./edit-with-ai-page.lib";

/**
 * The "Edit with AI" chat (owner request 2026-11-26), the assistant panel of
 * the website editor's AI layout, on the shared streaming `<AiChat>` (ROADMAP
 * F-142x): the reply is written as it streams, with its step line, Stop (or
 * Esc), Undo and "Try again". The page adds photos and files (picked, dropped or pasted), the
 * section selected on the canvas, confirm cards and the AI credits left. The
 * top bar and the canvas are the editor's; every change goes through the
 * server, which checks the store again.
 */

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
  /** AI credits left; null hides the chip (credits don't apply while billing is off). */
  credits: number | null;
  /** The translate card's button (the editor's AI translation). */
  onTranslateSite?: () => Promise<TranslateOutcome>;
}) {
  const locale = useLocale();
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
  const photoHost = useMemo(() => sellerPhotoHost(storeId), [storeId]);

  useEffect(() => {
    apiRef.current = api;
  });

  const focusInput = () => requestAnimationFrame(() => root.current?.querySelector("textarea")?.focus());

  const pick = (idea: Idea) => {
    chat.chat.setDraft(t(`suggestions.text.${idea}`));
    if (PHOTO_IDEAS.has(idea)) fileInput.current?.click();
    focusInput();
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (readOnly) return;
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length) chat.addFiles(files);
  };

  // A screenshot or copied photo pasted into the message box; pasted text stays text.
  const onPaste = (event: ClipboardEvent) => {
    if (readOnly) return;
    const files = pastedFiles(event.clipboardData);
    if (!files.length) return;
    event.preventDefault();
    chat.addFiles(files);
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
      onPaste={onPaste}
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
          creditsHref={getPathname({ href: CREDITS_HREF, locale })}
          readOnly={readOnly}
          placeholder={api.mention ? tAgent("placeholderMention", { name: api.mention.label }) : t("composer.placeholder")}
          emptyState={<EmptyIntro api={api} onPick={pick} />}
          retryable={canRetryError}
          errorText={(error) => t(`errors.${chatErrorKey(error)}`)}
          renderUserExtra={(extra) => <SentAttachments extra={extra} />}
          renderExtra={(view) => (
            <>
              <ReplyExtra
                view={view}
                storeId={storeId}
                onConfirm={(id) => void chat.confirm(id)}
                onCancel={(id) => void chat.cancel(id)}
                {...(onTranslateSite && { onTranslate: onTranslateSite })}
                {...(!readOnly && { onPlacePhoto: (card, slot, choice) => api.placePhoto(photoHost, card, slot, choice) })}
                {...(api.compact && view.siteChanges?.pageId && { onSeeChange: () => api.showChange(view.siteChanges!.pageId!, view.siteChanges!.changed ?? null) })}
              />
              {view.escalate && <AiChatEscalateButton chat={chat.chat} view={view} points={view.escalate.points} />}
            </>
          )}
          composerSlot={
            <ComposerExtras
              draftLength={draftLength}
              onPickFiles={(files) => chat.addFiles(files)}
              onRemove={(id) => chat.removeAttachment(id)}
              attachments={attachments}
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

const IDEA_ICONS = {
  improve: Wand2,
  hero: ImageIcon,
  faq: MessageCircleQuestion,
  reviews: Star,
  announcement: Megaphone,
  sectionImprove: Wand2,
  sectionCopy: Type,
  sectionPhoto: ImageIcon,
  sectionColors: Palette,
} as const satisfies Record<Idea, unknown>;

/** The empty chat: what to do in one line, and ideas for the page, or for the part picked on the preview. */
function EmptyIntro({ api, onPick }: { api: EditorAssistantApi; onPick: (idea: Idea) => void }) {
  const t = useTranslations("editWithAi");
  const { mention, compact, readOnly } = api;
  return (
    <div className="flex flex-col gap-4 px-1 pt-4 lg:pt-6">
      <div className="flex flex-col gap-1.5 px-2">
        <h2 className="text-[20px] leading-snug font-bold text-balance break-words text-(--s-ink)">{mention ? t("empty.sectionTitle", { name: mention.label }) : t("empty.title")}</h2>
        <p className="text-[13.5px] leading-[1.8] text-pretty text-(--s-muted)">{mention ? t("empty.sectionBody") : compact ? t("empty.bodyCompact") : t("empty.body")}</p>
      </div>
      <ul aria-label={t("suggestions.label")} className="flex flex-col">
        {ideasFor(api).map((idea) => {
          const Icon = IDEA_ICONS[idea];
          return (
            <li key={idea} className="border-t border-(--s-line-soft) first:border-t-0">
              <button
                type="button"
                disabled={readOnly}
                onClick={() => onPick(idea)}
                className="group flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-2 text-start text-[13.5px] font-semibold text-(--s-ink) transition-colors hover:bg-(--s-hover) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--s-primary) disabled:cursor-default disabled:opacity-50"
              >
                <Icon className="size-[18px] shrink-0 text-(--s-subtle) transition-colors group-hover:text-(--s-primary)" aria-hidden />
                {t(`suggestions.chip.${idea}`)}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
