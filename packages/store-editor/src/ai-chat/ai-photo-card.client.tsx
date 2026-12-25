"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ImagePlus, LoaderCircle } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import type { AgentPhotoSlot } from "@workspace/store-sections/agent-photos";
import { AI_PHOTO_TYPES, type AiPhotoCard as Card, type AiPhotoChoice, type AiPhotoError, type AiPhotoItem, type AiPhotoPlace } from "../lib/ai-photos.lib";
import { EditorImage } from "../media/editor-image";

export type AiPhotoCardProps = {
  card: Card;
  /** Puts the photo in its place (`placeAiPhotoChoice`). */
  onPlace: (slot: AgentPhotoSlot, choice: AiPhotoChoice) => Promise<{ ok: true } | { ok: false; error: AiPhotoError }>;
  readOnly?: boolean;
};

const keyOf = (photo: AiPhotoItem) => (photo.kind === "stock" ? `stock:${photo.id}` : `media:${photo.path}`);

/**
 * Photos to tap under an AI reply (F-142): per place on the site, a few stock
 * photos (or the ones the seller attached) and "Upload your photo". One tap
 * puts it on the site; another tap swaps it.
 */
export function AiPhotoCard({ card, onPlace, readOnly = false }: AiPhotoCardProps) {
  const t = useTranslations("storeEditor.aiChat.photos");
  const stock = card.places.some((p) => p.photos.some((photo) => photo.kind === "stock"));
  const live = card.places.some((p) => p.slot.kind === "category");
  return (
    <div role="group" aria-label={t("title")} className="flex flex-col gap-3 rounded-2xl border border-(--s-line) bg-(--s-surface) p-3">
      {live && <p className="text-[12px] leading-[1.7] text-(--s-muted)">{t("categoryLive")}</p>}
      {card.places.map((place) => (
        <Place key={JSON.stringify(place.slot)} place={place} onPlace={(choice) => onPlace(place.slot, choice)} readOnly={readOnly} />
      ))}
      {stock && (
        <a href="https://www.pexels.com" target="_blank" rel="noopener noreferrer" className="self-start text-[11px] text-(--s-subtle) underline-offset-2 hover:underline">
          {t("attribution")}
        </a>
      )}
    </div>
  );
}

type PlaceState = { busy: string | null; done: string | null; error: AiPhotoError | null };

function Place({ place, onPlace, readOnly }: { place: AiPhotoPlace; onPlace: (choice: AiPhotoChoice) => ReturnType<AiPhotoCardProps["onPlace"]>; readOnly: boolean }) {
  const t = useTranslations("storeEditor.aiChat.photos");
  const [state, setState] = useState<PlaceState>({ busy: null, done: null, error: null });
  const file = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const disabled = readOnly || state.busy !== null;

  const run = async (key: string, choice: AiPhotoChoice) => {
    setState((s) => ({ ...s, busy: key, error: null }));
    const result = await onPlace(choice);
    setState((s) => ({ busy: null, done: result.ok ? key : s.done, error: result.ok ? null : result.error }));
  };

  return (
    <div role="group" aria-labelledby={labelId} className="flex min-w-0 flex-col gap-1.5">
      <span id={labelId} dir="auto" className="text-[13px] font-bold break-words text-(--s-ink)">
        {place.label || t("photo")}
      </span>
      {place.photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-1.5">
          {place.photos.map((photo, i) => {
            const key = keyOf(photo);
            const done = state.done === key;
            const name = photo.kind === "stock" ? photo.alt || t("photoBy", { name: photo.photographer }) : t("yourPhoto", { number: i + 1 });
            return (
              <li key={key} className="flex min-w-0 flex-col gap-0.5">
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={done}
                  aria-label={t("use", { name })}
                  onClick={() => void run(key, photo.kind === "stock" ? { kind: "stock", id: photo.id } : { kind: "media", path: photo.path })}
                  className={cn(
                    "relative block aspect-square w-full cursor-pointer overflow-hidden rounded-lg bg-(--s-hover) ring-1 ring-(--s-line) transition hover:ring-2 hover:ring-(--s-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--s-primary) disabled:cursor-default",
                    done && "ring-2 ring-(--s-primary)",
                  )}
                >
                  <EditorImage src={photo.thumbUrl} alt="" fill sizes="160px" className="object-cover" />
                  {state.busy === key && (
                    <span className="absolute inset-0 grid place-items-center bg-black/45">
                      <LoaderCircle className="size-5 animate-spin text-white motion-reduce:animate-none" aria-hidden />
                    </span>
                  )}
                  {done && (
                    <span className="absolute inset-e-1 top-1 grid size-5 place-items-center rounded-full bg-(--s-solid) text-(--s-solid-fg)">
                      <Check className="size-3.5" aria-hidden />
                    </span>
                  )}
                </button>
                {photo.kind === "stock" && photo.photographer && (
                  <a
                    href={photo.pageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={t("photoBy", { name: photo.photographer })}
                    aria-label={t("photoBy", { name: photo.photographer })}
                    dir="auto"
                    className="truncate text-[10px] text-(--s-subtle) underline-offset-2 hover:underline"
                  >
                    {photo.photographer}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <input
        ref={file}
        type="file"
        accept={AI_PHOTO_TYPES.join(",")}
        className="hidden"
        aria-hidden
        tabIndex={-1}
        onChange={(event) => {
          const picked = event.target.files?.[0];
          // The same file can be picked again.
          event.target.value = "";
          if (picked) void run("file", { kind: "file", file: picked });
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => file.current?.click()}
        className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-(--s-line) px-3 text-[12.5px] font-semibold text-(--s-ink) transition-colors hover:border-(--s-primary) focus-visible:outline-2 focus-visible:outline-(--s-primary) disabled:cursor-default disabled:opacity-60"
      >
        {state.busy === "file" ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <ImagePlus className="size-4 text-(--s-subtle)" aria-hidden />}
        {state.busy === "file" ? t("uploading") : t("upload")}
      </button>
      <span role="status" className={cn("text-[12px]", state.error ? "text-destructive" : "text-(--s-muted)", !state.busy && !state.error && !state.done && "sr-only")}>
        {state.busy ? t("placing") : state.error ? t(`errors.${state.error}`) : state.done ? t("done") : ""}
      </span>
    </div>
  );
}
