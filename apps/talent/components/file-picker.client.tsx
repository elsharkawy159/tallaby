"use client";

import { FileText, Paperclip, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { TALENT_FILE_MAX_BYTES, TALENT_FILE_TYPES } from "@workspace/lib/freelancers";
import { cn } from "@workspace/ui/lib/utils";
import type { Files } from "@/lib/use-files.client";

/* Private files in a form: what was picked, and the button that picks. */

/** What went wrong with the last picked files, or null. */
export function useFileProblem({ problem, max }: Files): string | null {
  const t = useTranslations("files.problems");
  const tErrors = useTranslations("errors");
  if (!problem) return null;
  if (problem.problem === "type" || problem.problem === "size" || problem.problem === "too_many") return t(problem.problem, { name: problem.name, max, mb: TALENT_FILE_MAX_BYTES / 1024 / 1024 });
  return tErrors(problem.problem);
}

export function PickedFiles({ files, className }: { files: Files; className?: string }) {
  const t = useTranslations("files");
  if (files.files.length === 0) return null;
  return (
    <ul className={cn("flex flex-wrap gap-2", className)}>
      {files.files.map(({ key, name, progress, file }) => (
        <li key={key} className="relative flex h-11 max-w-[240px] min-w-0 items-center gap-2 overflow-hidden rounded-(--s-r-field) border border-(--s-line) bg-(--s-tint) ps-3 text-[13px]">
          <FileText aria-hidden className="size-4 shrink-0 text-(--s-subtle)" />
          <bdi className="truncate font-semibold text-(--s-text)">{name}</bdi>
          <button type="button" onClick={() => files.remove(key)} aria-label={t("remove", { name })} className="grid h-full w-10 shrink-0 cursor-pointer place-items-center text-(--s-subtle) hover:text-(--s-ink)">
            <X aria-hidden className="size-4" />
          </button>
          {!file && (
            <span role="progressbar" aria-label={t("uploading")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} className="absolute inset-x-0 bottom-0 h-1 bg-(--s-fill)">
              <span className="block h-full bg-(--s-primary) transition-[width] duration-150" style={{ width: `${Math.max(6, progress * 95)}%` }} />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** The input covers its label, so a tap, the keyboard and dropping files on it all work. `icon` leaves the words to screen readers. */
export function FileButton({ files, icon = false, disabled }: { files: Files; icon?: boolean; disabled?: boolean }) {
  const t = useTranslations("files");
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center gap-2 text-(--s-body) transition-colors has-disabled:opacity-45 has-focus-visible:outline-[3px] has-focus-visible:outline-offset-2 has-focus-visible:outline-(--s-focus)",
        icon ? "size-11 rounded-full hover:bg-(--s-hover)" : "h-11 self-start rounded-full border-[1.5px] border-(--s-outline) bg-(--s-surface) px-4 text-[13px] font-bold hover:border-(--s-outline-hover)",
      )}
    >
      <Paperclip aria-hidden className={icon ? "size-5" : "size-4"} />
      {!icon && t("add")}
      <input
        type="file"
        multiple
        accept={TALENT_FILE_TYPES.join(",")}
        aria-label={t("add")}
        disabled={disabled || files.files.length >= files.max}
        onChange={(event) => {
          const chosen = [...(event.target.files ?? [])];
          // Picking the same file again must count as a change.
          event.target.value = "";
          if (chosen.length > 0) files.add(chosen);
        }}
        className="absolute inset-0 size-full cursor-pointer text-[0] opacity-0 file:cursor-pointer disabled:cursor-not-allowed"
      />
    </span>
  );
}

/** The field of a job and a proposal. */
export function FilesField({ files }: { files: Files }) {
  const t = useTranslations("files");
  const tCommon = useTranslations("common");
  const problem = useFileProblem(files);
  return (
    <div role="group" aria-label={t("title")} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-(length:--s-fs-md) font-bold text-(--s-text)">{t("title")}</span>
        <small className="text-xs font-medium text-(--s-faint)">{tCommon("optional")}</small>
      </div>
      <PickedFiles files={files} />
      <FileButton files={files} />
      {problem ? (
        <p role="alert" className="text-xs font-semibold text-destructive">
          {problem}
        </p>
      ) : (
        <p className="text-xs text-pretty text-(--s-subtle)">{t("note", { max: files.max, mb: TALENT_FILE_MAX_BYTES / 1024 / 1024 })}</p>
      )}
    </div>
  );
}
