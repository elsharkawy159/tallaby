"use client";

import { AtSign, FileSpreadsheet, Loader2, Paperclip, TriangleAlert, X } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { EDIT_WITH_AI_LIMITS } from "./server/edit-with-ai.dto";
import type { PendingAttachment } from "./edit-with-ai-chat.lib";

/** What the file picker offers; the chat checks each file again (`classifyFile`) and the server checks the bytes. */
export const ATTACH_ACCEPT = "image/jpeg,image/png,image/webp,.csv,.xls,.xlsx,.pdf";

/**
 * The page's part of `<AiChat>`'s message box (its `composerSlot`, beside the
 * send button): the section selected on the canvas, the photo and file chips
 * with their upload state, the attach button, "sending when the uploads
 * finish", the length counter and the AI credits chip. `<AiChat>` owns the
 * text box, the keys, Send and Stop.
 */
export function ComposerExtras({
  draftLength,
  onPickFiles,
  onRemove,
  attachments,
  pending,
  waitingUploads,
  fileRef,
  mention,
  onRemoveMention,
  footer,
}: {
  draftLength: number;
  onPickFiles: (files: File[]) => void;
  onRemove: (id: string) => void;
  attachments: readonly PendingAttachment[];
  pending: boolean;
  waitingUploads: boolean;
  fileRef: RefObject<HTMLInputElement | null>;
  /** The section selected on the canvas: a site edit then changes it. */
  mention?: { label: string; context: string } | null;
  onRemoveMention?: () => void;
  /** At the end of the row (the AI credits chip). */
  footer?: ReactNode;
}) {
  const t = useTranslations("editWithAi.composer");
  const tAgent = useTranslations("storeEditor.agent");
  const max = EDIT_WITH_AI_LIMITS.message;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      {(mention || attachments.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {mention && (
            <span
              className="inline-flex max-w-full items-center gap-1 rounded-lg bg-(--s-tint) py-1 ps-2 pe-1 text-[12.5px] text-(--s-ink)"
              title={tAgent("mentionTitle", { name: mention.label, context: mention.context })}
            >
              <AtSign className="size-3.5 shrink-0 text-(--s-subtle)" aria-hidden />
              <span className="truncate font-semibold">{mention.label}</span>
              {mention.context && mention.context !== mention.label && <span className="truncate text-(--s-subtle)">· {mention.context}</span>}
              <button
                type="button"
                aria-label={tAgent("removeMention")}
                onClick={onRemoveMention}
                className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-(--s-subtle) hover:bg-(--s-hover) hover:text-(--s-ink) max-lg:size-8"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </span>
          )}
          {attachments.length > 0 && (
            <ul aria-label={t("attachments")} className="flex flex-wrap gap-1.5">
              {attachments.map((a) => (
                <AttachmentChip key={a.id} attachment={a} onRemove={() => onRemove(a.id)} />
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="flex min-w-0 items-center gap-1">
        <button
          type="button"
          disabled={pending}
          aria-label={t("attach")}
          title={t("attach")}
          onClick={() => fileRef.current?.click()}
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-(--s-subtle) transition-colors hover:bg-(--s-hover) hover:text-(--s-ink) disabled:cursor-default disabled:opacity-40 [&_svg]:size-[18px]"
        >
          <Paperclip aria-hidden />
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept={ATTACH_ACCEPT}
          className="hidden"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            if (files.length) onPickFiles(files);
          }}
        />
        <span className="min-w-0 flex-1 truncate px-1 text-[11.5px] text-(--s-faint)" aria-live="polite">
          {waitingUploads ? t("waitingUploads") : draftLength > max * 0.8 ? t("counter", { count: draftLength, max }) : ""}
        </span>
        {footer}
      </div>
    </div>
  );
}

function AttachmentChip({ attachment: a, onRemove }: { attachment: PendingAttachment; onRemove: () => void }) {
  const t = useTranslations("editWithAi.composer");
  const tErr = useTranslations("editWithAi.attachError");
  const status = a.status === "error" ? tErr(a.error ?? "upload") : a.status === "uploading" ? t("uploading") : t("ready");
  return (
    <li
      className={cn(
        "flex max-w-[240px] items-center gap-2 rounded-xl border bg-(--s-surface-2) py-1 ps-1 pe-1.5",
        a.status === "error" ? "border-destructive/50" : "border-(--s-line)",
      )}
    >
      <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-(--s-fill) text-(--s-subtle)">
        {a.kind === "image" && (a.previewUrl || a.url) ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local object URL or the store's media URL
          <img src={a.previewUrl ?? a.url} alt="" className="size-full object-cover" />
        ) : a.status === "error" ? (
          <TriangleAlert className="size-4 text-destructive" aria-hidden />
        ) : (
          <FileSpreadsheet className="size-4" aria-hidden />
        )}
        {a.status === "uploading" && (
          <span className="absolute inset-0 grid place-items-center bg-black/35">
            <Loader2 className="size-4 animate-spin text-white" aria-hidden />
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[12px] font-semibold text-(--s-ink)" dir="auto">
          {a.name}
        </span>
        <span role={a.status === "error" ? "alert" : undefined} className={cn("truncate text-[11px]", a.status === "error" ? "text-destructive" : "text-(--s-subtle)")}>
          {status}
        </span>
        {a.status === "uploading" && (
          <span className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-(--s-fill)" role="progressbar" aria-label={t("uploadingName", { name: a.name })}>
            <span className="block h-full w-full animate-pulse rounded-full bg-(--s-primary)/60 motion-reduce:animate-none" />
          </span>
        )}
      </span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={t("remove", { name: a.name })}
        className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-(--s-subtle) hover:bg-(--s-hover) hover:text-(--s-ink)"
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </li>
  );
}
