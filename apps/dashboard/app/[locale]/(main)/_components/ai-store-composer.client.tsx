"use client";

import { FileSpreadsheet, ImagePlus, Images, Link2, Loader2, Palette, Sparkles, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover";
import { useRouter } from "@/i18n/navigation";
import { SellerButton } from "@/components/seller-ui";
import { readLogoColors } from "@/lib/brand/logo-colors.client";
import { cn } from "@/lib/utils";
import { post, postJson, shrinkImage } from "@/app/[locale]/(main)/ai-builder/builder.client";
import { BUILDER_LIMITS, type BuilderChatResponse } from "@/app/[locale]/(main)/ai-builder/builder.dto";
import { readSocialLinks } from "@/app/[locale]/(main)/ai-builder/builder.lib";
import { checkPickedFile, isPdfFile, readSheetFile } from "@/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file-parse.client";
import { BRAND_SWATCHES } from "@/app/[locale]/(builder)/ai-builder/_components/question-card.client";
import { attachFileBody, normalizeHex } from "@/app/[locale]/(builder)/ai-builder/_components/workspace.lib";

/**
 * "Create your store with AI" on a new seller's home (ROADMAP.md F-158b): a
 * description, and optionally a page link, page screenshots, a logo, a product
 * file and a colour. It sends all of it once (`/api/ai/store-builder/begin`)
 * and opens the AI Store Builder, which asks only for what is missing. Photos
 * are shrunk here; the product file is read here too, never on the server.
 */

type Photo = { file: File; url: string };
type PhotoSlot = "logo" | "shot";

const IMAGE_TYPES = "image/jpeg,image/png,image/webp";

export function AiStoreComposer({ storeId, replacesDesign }: { storeId: string; replacesDesign: boolean }) {
  const t = useTranslations("home.aiStore");
  const tBuilder = useTranslations("aiBuilder");
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);
  const [logo, setLogo] = useState<Photo | null>(null);
  const [shots, setShots] = useState<Photo[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [colorOpen, setColorOpen] = useState(false);
  const [hex, setHex] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const shotInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Preview links are freed when the box goes away.
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const made = urls.current;
    return () => made.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  const photo = (picked: File): Photo => {
    const url = URL.createObjectURL(picked);
    urls.current.add(url);
    return { file: picked, url };
  };

  const pickPhotos = (slot: PhotoSlot, picked: File[]) => {
    const images = picked.filter((item) => IMAGE_TYPES.split(",").includes(item.type));
    setError(images.length < picked.length ? tBuilder("errors.badFile") : null);
    if (slot === "logo") {
      if (images[0]) setLogo(photo(images[0]));
      return;
    }
    const room = BUILDER_LIMITS.shots - shots.length;
    if (images.length > room) setError(t("tooManyShots", { max: BUILDER_LIMITS.shots }));
    setShots((current) => [...current, ...images.slice(0, room).map(photo)]);
  };

  const pickFile = (picked: File) => {
    try {
      if (isPdfFile(picked)) throw new Error("pdf");
      checkPickedFile(picked);
      setFile(picked);
      setError(null);
    } catch {
      setError(t("badFile"));
    }
  };

  const chooseColor = (value: string | null) => {
    setColor(value);
    setColorOpen(false);
    setHex("");
  };

  const typedLink = link.trim();
  const canSend = !busy && (text.trim().length >= 3 || shots.length > 0 || Boolean(logo));

  const submit = async () => {
    if (!canSend) return;
    if (typedLink && !readSocialLinks(typedLink).length) {
      setLinkOpen(true);
      setError(t("linkBad"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // The file first: if it can't be read, nothing was sent yet.
      const sheet = file ? await readSheetFile(file, await file.arrayBuffer()).catch(() => null) : null;
      if (file && !sheet) {
        setError(t("badFile"));
        setBusy(false);
        return;
      }
      const form = new FormData();
      const logoColors = logo ? await readLogoColors(logo.file).catch(() => []) : [];
      form.set("fields", JSON.stringify({ storeId, text: text.trim(), links: typedLink, color, logoColors: logoColors.slice(0, 3), fileFollows: Boolean(sheet) }));
      if (logo) form.set("logo", await shrinkImage(logo.file), "logo.jpg");
      for (const shot of shots) form.append("shot", await shrinkImage(shot.file), "shot.jpg");

      const begun = await post<BuilderChatResponse>("/api/ai/store-builder/begin", { method: "POST", body: form });
      if (!begun.ok) {
        setError(tBuilder.has(`errors.${begun.error}` as never) ? tBuilder(`errors.${begun.error}` as never) : tBuilder("errors.failed"));
        setBusy(false);
        return;
      }
      // If this fails, the builder says the file couldn't be read and asks again.
      if (sheet) await postJson("/api/ai/store-builder/chat", attachFileBody(sheet.model));
      router.push("/ai-builder");
    } catch {
      setError(tBuilder("errors.badFile"));
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby={`${id}-title`} className="sui-rise flex flex-col gap-3 rounded-[24px] border border-(--s-line) bg-(--s-surface) p-5 shadow-(--s-shadow-card) max-[600px]:p-4">
      <div>
        <h2 id={`${id}-title`} className="flex items-center gap-2 text-lg font-bold leading-[1.45] text-(--s-ink)">
          <Sparkles className="size-5 shrink-0 text-accent-ink" aria-hidden />
          {t("title")}
        </h2>
        <p className="text-pretty text-[13.5px] leading-[1.7] text-(--s-muted)">{t("description")}</p>
      </div>

      <form
        aria-busy={busy}
        className="flex flex-col gap-2 rounded-[20px] border border-(--s-field) p-2 transition-colors focus-within:border-(--tallaby-teal-300)"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <textarea
          rows={3}
          value={text}
          maxLength={BUILDER_LIMITS.textMax}
          disabled={busy}
          placeholder={t("placeholder")}
          aria-label={t("label")}
          className="field-sizing-content max-h-60 min-h-20 w-full resize-none bg-transparent px-2.5 py-2 text-[15px] leading-[1.7] text-(--s-ink) outline-none placeholder:text-(--s-placeholder)"
          onChange={(event) => setText(event.target.value)}
        />

        {linkOpen && (
          <div className="flex flex-col gap-1 px-2.5">
            <input
              autoFocus
              dir="ltr"
              type="text"
              inputMode="url"
              value={link}
              maxLength={500}
              disabled={busy}
              placeholder={t("linkPlaceholder")}
              aria-label={t("link")}
              aria-describedby={`${id}-link-hint`}
              className="h-11 w-full rounded-xl border border-(--s-field) bg-(--s-surface) px-3 text-[14px] text-(--s-ink) outline-none focus:border-(--tallaby-teal-300)"
              onChange={(event) => setLink(event.target.value)}
            />
            <p id={`${id}-link-hint`} className="text-[12.5px] text-(--s-subtle)">
              {t("linkHint")}
            </p>
          </div>
        )}

        {(logo || shots.length > 0 || file) && (
          <ul className="flex flex-wrap gap-2 px-2">
            {logo && <PhotoChip src={logo.url} name={t("logo")} label={t("remove", { name: t("logo") })} disabled={busy} onRemove={() => setLogo(null)} />}
            {shots.map((shot, index) => {
              const name = t("shotName", { number: index + 1 });
              return <PhotoChip key={shot.url} src={shot.url} name={name} label={t("remove", { name })} disabled={busy} onRemove={() => setShots((current) => current.filter((item) => item !== shot))} />;
            })}
            {file && (
              <Chip label={t("remove", { name: file.name })} disabled={busy} onRemove={() => setFile(null)}>
                <FileSpreadsheet className="size-4 shrink-0" aria-hidden />
                <span className="max-w-40 truncate" dir="ltr">
                  {file.name}
                </span>
              </Chip>
            )}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <Tool icon={<Images aria-hidden />} disabled={busy || shots.length >= BUILDER_LIMITS.shots} onClick={() => shotInput.current?.click()}>
            {t("shots")}
          </Tool>
          <Tool icon={<ImagePlus aria-hidden />} disabled={busy} onClick={() => logoInput.current?.click()}>
            {t("logo")}
          </Tool>
          <Tool icon={<Link2 aria-hidden />} disabled={busy} pressed={linkOpen} onClick={() => setLinkOpen((open) => !open)}>
            {t("link")}
          </Tool>
          <Tool icon={<FileSpreadsheet aria-hidden />} disabled={busy} onClick={() => fileInput.current?.click()}>
            {t("file")}
          </Tool>
          <Popover open={colorOpen} onOpenChange={setColorOpen}>
            <PopoverTrigger asChild>
              <button type="button" disabled={busy} className={toolClass}>
                {color ? <span className="size-4 rounded-full ring-1 ring-black/15" style={{ backgroundColor: color }} aria-hidden /> : <Palette aria-hidden />}
                {t("color")}
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-64 p-3">
              <p className="mb-2 text-[13px] font-bold text-(--s-ink)">{t("colorPick")}</p>
              <div className="grid grid-cols-5 gap-1.5">
                {BRAND_SWATCHES.map((swatch) => (
                  <button key={swatch} type="button" aria-label={swatch} aria-pressed={color === swatch} onClick={() => chooseColor(swatch)} className="grid size-11 cursor-pointer place-items-center rounded-full aria-pressed:ring-2 aria-pressed:ring-(--s-focus)">
                    <span className="size-8 rounded-full ring-1 ring-black/10" style={{ backgroundColor: swatch }} />
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <input
                  dir="ltr"
                  value={hex}
                  maxLength={7}
                  placeholder="#1e5bb8"
                  aria-label={tBuilder("ws.composer.hex")}
                  className="h-11 min-w-0 flex-1 rounded-xl border border-(--s-field) bg-(--s-surface) px-3 font-montserrat text-[13px] text-(--s-ink) outline-none focus:border-(--tallaby-teal-300)"
                  onChange={(event) => setHex(event.target.value)}
                  onKeyDown={(event) => {
                    const value = normalizeHex(hex);
                    if (event.key !== "Enter") return;
                    // Never the form's own submit.
                    event.preventDefault();
                    if (value) chooseColor(value);
                  }}
                />
                <SellerButton type="button" size="sm" className="min-h-11" disabled={!normalizeHex(hex)} onClick={() => chooseColor(normalizeHex(hex))}>
                  {tBuilder("ws.composer.useColor")}
                </SellerButton>
              </div>
              {color && (
                <button type="button" onClick={() => chooseColor(null)} className="mt-1 min-h-11 cursor-pointer text-[13px] font-semibold text-(--s-link)">
                  {t("noColor")}
                </button>
              )}
            </PopoverContent>
          </Popover>

          <SellerButton type="submit" variant="amber" disabled={!canSend} className="ms-auto min-h-11 max-[600px]:w-full">
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
            {busy ? t("reading") : t("submit")}
          </SellerButton>
        </div>

        <PhotoInput inputRef={logoInput} onPick={(picked) => pickPhotos("logo", picked)} />
        <PhotoInput inputRef={shotInput} multiple onPick={(picked) => pickPhotos("shot", picked)} />
        <input
          ref={fileInput}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(event) => {
            const picked = event.target.files?.[0];
            event.target.value = "";
            if (picked) pickFile(picked);
          }}
        />
      </form>

      {error && (
        <p role="alert" className="text-[13px] font-semibold text-destructive">
          {error}
        </p>
      )}
      {replacesDesign && <p className="text-[12.5px] text-(--s-subtle)">{t("keeps")}</p>}
    </section>
  );
}

const toolClass =
  "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-(--s-line) px-3 text-[13px] font-semibold text-(--s-body) transition-colors hover:bg-(--s-hover) aria-pressed:bg-(--s-fill) disabled:cursor-default disabled:opacity-40 [&_svg]:size-4";

function Tool({ icon, pressed, disabled, onClick, children }: { icon: ReactNode; pressed?: boolean; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" disabled={disabled} {...(pressed !== undefined && { "aria-pressed": pressed })} onClick={onClick} className={toolClass}>
      {icon}
      {children}
    </button>
  );
}

function Chip({ label, disabled, onRemove, children, className }: { label: string; disabled: boolean; onRemove: () => void; children: ReactNode; className?: string }) {
  return (
    <li className={cn("flex min-h-11 items-center gap-2 rounded-xl border border-(--s-line) bg-(--s-tint) ps-2.5 text-[13px] text-(--s-body)", className)}>
      {children}
      <button type="button" aria-label={label} disabled={disabled} onClick={onRemove} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-(--s-subtle) hover:text-(--s-ink) disabled:cursor-default disabled:opacity-40">
        <X className="size-4" aria-hidden />
      </button>
    </li>
  );
}

function PhotoChip({ src, name, ...rest }: { src: string; name: string; label: string; disabled: boolean; onRemove: () => void }) {
  return (
    <Chip {...rest} className="ps-1 max-[600px]:gap-0">
      {/* A local preview (blob:), which next/image can't load. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className="size-9 rounded-lg object-cover" />
      <span className="max-[600px]:sr-only">{name}</span>
    </Chip>
  );
}

function PhotoInput({ inputRef, multiple, onPick }: { inputRef: React.RefObject<HTMLInputElement | null>; multiple?: boolean; onPick: (files: File[]) => void }) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept={IMAGE_TYPES}
      multiple={multiple}
      className="hidden"
      onChange={(event) => {
        const picked = [...(event.target.files ?? [])];
        event.target.value = "";
        if (picked.length) onPick(picked);
      }}
    />
  );
}
