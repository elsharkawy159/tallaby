"use client";

import Image from "next/image";
import { ImagePlus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { FREELANCER_IMAGE_MAX_BYTES, FREELANCER_IMAGE_TYPES, freelancerImageUrl } from "@workspace/lib/freelancers";
import { cn } from "@workspace/ui/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import type { Upload } from "@/lib/uploads.lib";
import type { Uploads } from "@/lib/use-uploads.client";

/* Pictures in a form. The file input covers its box, so a tap, the keyboard and dropping files on it all work. */

type InputProps = { id: string; name: string; "aria-invalid"?: boolean; "aria-describedby"?: string };

const boxClass =
  "relative grid place-items-center overflow-hidden border-[1.5px] border-dashed border-(--s-field-strong) bg-(--s-tint) text-(--s-subtle) transition-colors duration-150 hover:border-(--s-primary) has-focus-visible:outline-[3px] has-focus-visible:outline-offset-2 has-focus-visible:outline-(--s-focus) has-aria-invalid:border-destructive";

export const uploadSrc = (upload: Upload | undefined) => upload?.preview ?? freelancerImageUrl(upload?.path ?? null);

/** What went wrong with the last picked files, for the field's error line. */
export function useUploadProblem({ problem, max }: Uploads): string | null {
  const t = useTranslations("uploads.problems");
  const tErrors = useTranslations("errors");
  if (!problem) return null;
  if (problem.problem === "type" || problem.problem === "size" || problem.problem === "too_many") {
    return t(problem.problem, { name: problem.name, max, mb: FREELANCER_IMAGE_MAX_BYTES / 1024 / 1024 });
  }
  return tErrors(problem.problem);
}

function FileInput({ uploads, ...props }: InputProps & { uploads: Uploads; "aria-label"?: string }) {
  return (
    <input
      type="file"
      accept={FREELANCER_IMAGE_TYPES.join(",")}
      multiple={uploads.max > 1}
      onChange={(event) => {
        const files = [...(event.target.files ?? [])];
        // Picking the same file again must count as a change.
        event.target.value = "";
        if (files.length > 0) uploads.add(files);
      }}
      className="absolute inset-0 z-[1] size-full cursor-pointer text-[0] opacity-0 file:cursor-pointer"
      {...props}
    />
  );
}

function Progress({ upload }: { upload: Upload }) {
  const t = useTranslations("uploads");
  if (upload.path) return null;
  return (
    <span role="progressbar" aria-label={t("uploading")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(upload.progress * 100)} className="absolute inset-x-2 bottom-2 h-1.5 overflow-hidden rounded-full bg-black/45">
      <span className="block h-full rounded-full bg-accent transition-[width] duration-150" style={{ width: `${Math.max(6, upload.progress * 100)}%` }} />
    </span>
  );
}

/** The wide picture of a service or a work; `wide` is the strip on top of a profile. */
export function CoverPicker({ uploads, wide = false, ...input }: InputProps & { uploads: Uploads; wide?: boolean }) {
  const t = useTranslations("uploads");
  const upload = uploads.uploads.at(-1);
  const src = uploadSrc(upload);
  return (
    <div className={cn(boxClass, wide ? "aspect-[4/1] min-h-28" : "aspect-[16/10] max-w-[440px]", "w-full rounded-(--s-r-card)", src && "border-solid border-(--s-line)")}>
      {src ? (
        <Image src={src} alt="" fill sizes={wide ? "(max-width: 860px) 100vw, 800px" : "440px"} className="object-cover" />
      ) : (
        <span className="flex flex-col items-center gap-1 px-4 text-center">
          <ImagePlus aria-hidden className="mb-1 size-6" />
          <b className="text-sm font-bold text-(--s-ink)">{t("pick")}</b>
          <span className="text-xs">{t("formats")}</span>
        </span>
      )}
      <FileInput uploads={uploads} {...input} />
      {src && <span className="pointer-events-none absolute end-2 top-2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white">{t("change")}</span>}
      {upload && <Progress upload={upload} />}
    </div>
  );
}

/** The freelancer's round photo. */
export function PhotoPicker({ uploads, person, ...input }: InputProps & { uploads: Uploads; /** Their name: its first letter stands in for a missing photo. */ person: string }) {
  const t = useTranslations("uploads");
  const upload = uploads.uploads.at(-1);
  const src = uploadSrc(upload);
  return (
    <div className="flex items-center gap-4">
      <div className={cn(boxClass, "size-24 shrink-0 rounded-full", src && "border-solid border-(--s-line)")}>
        {src || person ? <Avatar name={person} src={src} size={96} /> : <ImagePlus aria-hidden className="size-6" />}
        <FileInput uploads={uploads} {...input} />
        {upload && <Progress upload={upload} />}
      </div>
      {/* The input beside it does the work; this only says what a tap does. */}
      <div aria-hidden className="min-w-0 text-xs text-(--s-subtle)">
        <b className="block text-[13px] font-bold text-(--s-ink)">{t(src ? "change" : "pick")}</b>
        {t("formats")}
      </div>
    </div>
  );
}

/** Up to `uploads.max` pictures, in the order they were added. */
export function GalleryPicker({ uploads, ...input }: InputProps & { uploads: Uploads }) {
  const t = useTranslations("uploads");
  return (
    <ul className="grid grid-cols-4 gap-2.5 max-[600px]:grid-cols-3">
      {uploads.uploads.map((upload, index) => (
        <li key={upload.key} className="relative aspect-square overflow-hidden rounded-(--s-r-row) border border-(--s-line) bg-(--s-tint)">
          <Image src={uploadSrc(upload) ?? ""} alt={t("picture", { number: index + 1 })} fill sizes="160px" className="object-cover" />
          <button
            type="button"
            onClick={() => uploads.remove(upload.key)}
            aria-label={t("removePicture", { number: index + 1 })}
            className="absolute end-0 top-0 grid size-10 cursor-pointer place-items-center text-white [&>span]:hover:bg-black/80"
          >
            <span className="grid size-6 place-items-center rounded-full bg-black/60 transition-colors">
              <X aria-hidden className="size-3.5" />
            </span>
          </button>
          <Progress upload={upload} />
        </li>
      ))}
      {uploads.uploads.length < uploads.max && (
        <li className={cn(boxClass, "aspect-square rounded-(--s-r-row)")}>
          <span className="flex flex-col items-center gap-1 px-1 text-center text-xs font-semibold">
            <ImagePlus aria-hidden className="size-5" />
            {t("addMore")}
          </span>
          <FileInput uploads={uploads} {...input} />
        </li>
      )}
    </ul>
  );
}
