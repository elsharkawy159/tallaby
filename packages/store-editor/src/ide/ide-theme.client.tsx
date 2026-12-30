"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CircleAlert, Download, FileMinus, LoaderCircle, Upload } from "lucide-react";
import { toast } from "sonner";
import type { SkipReason, ThemeImportSummary } from "@workspace/lib/store-sites/theme-package";
import { MAX_THEME_ZIP_BYTES, fileSlug } from "@workspace/lib/store-sites/site-files";
import { Button } from "@workspace/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import type { IdeAdapter, IdeErrorKey } from "./ide-adapter.types";
import { ltr, useIdeErrorText, useIssueText } from "./ide-text.client";

type Checked = { zip: Uint8Array; name: string; summary: ThemeImportSummary };

/** Saves bytes as a file on the person's device. */
function download(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/zip" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Theme files (ROADMAP F-148h): the draft as a ZIP, and a ZIP into the draft.
 * An upload is checked first and says what it changes; the draft changes only
 * on the second press, and the live store only on Publish.
 */
export function ThemeFilesDialog({
  theme,
  storeName,
  readOnly,
  uiLocale,
  flush,
  onImport,
  onClose,
}: {
  theme: NonNullable<IdeAdapter["theme"]>;
  storeName: string;
  readOnly: boolean;
  uiLocale: string;
  /** Saves the open files first: a download has them, and an upload replaces nothing unsaved. False: it couldn't. */
  flush: () => Promise<boolean>;
  /** Puts the checked ZIP into the draft; null when it did (the host closes the dialog), else why not. */
  onImport: (zip: Uint8Array) => Promise<IdeErrorKey | null>;
  onClose: () => void;
}) {
  const t = useTranslations("storeEditor.ide.themeFiles");
  const tIde = useTranslations("storeEditor.ide");
  const errorText = useIdeErrorText();
  const issueText = useIssueText();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"download" | "check" | "import" | null>(null);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: NonNullable<typeof busy>, work: () => Promise<IdeErrorKey | null>) => {
    setBusy(kind);
    setError(null);
    try {
      const failed = await work();
      if (failed) setError(errorText(failed));
    } catch {
      setError(errorText("generic"));
    } finally {
      setBusy(null);
    }
  };

  const save = () =>
    run("download", async () => {
      if (!readOnly && !(await flush())) return "saveFileFirst";
      const result = await theme.export();
      if (!result.success) return result.error;
      download(result.data, `${fileSlug(storeName) || "store"}-theme.zip`);
      toast.success(t("downloaded"));
      return null;
    });

  const check = (file: File | undefined) => {
    if (!file) return;
    setChecked(null);
    void run("check", async () => {
      if (!/\.zip$/i.test(file.name)) return "zipInvalid";
      if (file.size > MAX_THEME_ZIP_BYTES) return "zipTooBig";
      const zip = new Uint8Array(await file.arrayBuffer());
      const result = await theme.import({ zip, apply: false });
      if (!result.success) return result.error;
      setChecked({ zip, name: file.name, summary: result.data.summary });
      return null;
    });
  };

  const apply = () =>
    run("import", async () => {
      if (!(await flush())) return "saveFileFirst";
      return onImport(checked!.zip);
    });

  const summary = checked?.summary;
  const pageName = ({ name, slug, isHome }: ThemeImportSummary["pages"][number]) => (isHome ? t("home") : (uiLocale === "en" ? (name.en ?? name.ar) : (name.ar ?? name.en)) || ltr(slug));
  const changes = summary && [
    ...summary.pages.map((page) => t(page.isNew ? "newPage" : "page", { name: pageName(page), count: page.sections })),
    ...(["header", "footer", "card"] as const).filter((part) => summary[part]).map((part) => tIde(`parts.${part}`)),
    ...(summary.theme ? [tIde("tree.theme")] : []),
    ...(summary.shared ? [t("shared", { count: summary.shared })] : []),
  ];
  const problems = summary?.problems ?? [];

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="flex max-h-[86dvh] flex-col sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("body")}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy !== null} onClick={() => void save()}>
            {busy === "download" ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Download aria-hidden />}
            {t("download")}
          </Button>
          {!readOnly && (
            <>
              <input
                ref={input}
                type="file"
                accept=".zip,application/zip"
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={(event) => {
                  check(event.target.files?.[0]);
                  // The same file can be chosen again after a change.
                  event.target.value = "";
                }}
              />
              <Button variant="outline" disabled={busy !== null} onClick={() => input.current?.click()}>
                {busy === "check" ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Upload aria-hidden />}
                {t(checked ? "uploadAnother" : "upload")}
              </Button>
            </>
          )}
        </div>

        {error && (
          <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {error}
          </p>
        )}

        {summary && (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pe-1" aria-live="polite">
            {problems.length > 0 ? (
              <section className="space-y-2">
                <h3 className="text-[13px] font-bold text-destructive">{t("problems")}</h3>
                <ul className="space-y-2">
                  {problems.map(({ path, issues }) => (
                    <li key={path} className="space-y-1 rounded-[10px] bg-(--s-tint) px-3 py-2">
                      <p dir="ltr" className="ide-name text-start text-[12px] font-semibold break-all text-(--s-ink)">
                        {path}
                      </p>
                      <ul className="space-y-1 text-xs leading-5 text-(--s-muted)">
                        {issues.slice(0, 5).map((issue, index) => {
                          const { text, detail, fallback } = issueText(issue);
                          return (
                            <li key={index}>
                              {issue.line !== undefined && <span className="font-semibold">{tIde("problemAt", { line: issue.line, column: issue.column ?? 1 })}: </span>}
                              {text} {detail ?? fallback}
                            </li>
                          );
                        })}
                        {issues.length > 5 && <li>{t("more", { count: issues.length - 5 })}</li>}
                      </ul>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <section className="space-y-2">
                <h3 className="text-[13px] font-bold text-(--s-ink)">{t("changes", { name: ltr(checked.name) })}</h3>
                <ul className="list-disc space-y-1 ps-5 text-[13px] leading-6 text-(--s-text)">
                  {changes!.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
                <p className="text-xs leading-5 text-(--s-muted)">{t("draftOnly")}</p>
              </section>
            )}
            {summary.skipped.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-[13px] font-bold text-(--s-ink)">{t("skipped")}</h3>
                <ul className="space-y-1 text-xs leading-5 text-(--s-muted)">
                  {summary.skipped.map(({ path, reason }) => (
                    <li key={path} className="flex items-start gap-2">
                      <FileMinus className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      <span className="min-w-0 break-words">
                        <span className="ide-name font-semibold break-all">{ltr(path)}</span>: {t(`reasons.${reason satisfies SkipReason}`)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {summary && problems.length === 0 && (
          <DialogFooter>
            <Button variant="ghost" disabled={busy !== null} onClick={onClose}>
              {tIde("dialogs.cancel")}
            </Button>
            <Button disabled={busy !== null} onClick={() => void apply()}>
              {busy === "import" && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
              {t("confirm")}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
