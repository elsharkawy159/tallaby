"use client";

import { useState } from "react";
import { CheckCircle2, FileSpreadsheet } from "lucide-react";
import { useTranslations } from "next-intl";
import { STORE_CURRENCIES } from "@workspace/lib";
import type { FileRow } from "@workspace/chat-agent/types";
import { BULK_LIMITS } from "@workspace/lib/products/file-rows";
import { FileReadError, readSheetFile, SHEET_EXTENSIONS } from "@workspace/lib/products/file-rows/read-sheet";
import { importFile } from "@/actions/setup";
import { SetupErrorNote, type SetupError } from "@/components/setup/setup-error.client";
import { Button, Field, FieldRow, Note, SectionCard, SelectInput } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { FILE_MAX_ROWS, toFileRows } from "@/lib/file-rows.lib";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

type Picked = { rows: FileRow[] } | { error: SetupError } | "reading" | "columns" | null;

const FILE_ERRORS = { tooLarge: "file_tooLarge", tooManyProducts: "file_tooManyProducts", empty: "file_empty" } as const;

async function read(file: File): Promise<Picked> {
  if (file.size > BULK_LIMITS.maxFileBytes) return { error: "file_tooLarge" };
  if (!SHEET_EXTENSIONS.some((extension) => file.name.toLowerCase().endsWith(extension))) return { error: "file_invalid" };
  try {
    const { model } = await readSheetFile(file, await file.arrayBuffer(), FILE_MAX_ROWS);
    const rows = toFileRows(model);
    return rows ? { rows } : "columns";
  } catch (error) {
    const code = error instanceof FileReadError ? error.code : "invalid";
    return { error: code in FILE_ERRORS ? FILE_ERRORS[code as keyof typeof FILE_ERRORS] : "file_invalid" };
  }
}

/** The file is read here, in the browser; only its rows are sent, and checked again. */
export function FileForm({ siteId, replaces, currency }: { siteId: string; replaces: boolean; currency: string }) {
  const t = useTranslations("setup.file");
  const router = useRouter();
  const [picked, setPicked] = useState<Picked>(null);
  const { pending, result, run, reset } = useServerAction(importFile, { ok: false, error: "generic" }, ({ ok }) => {
    if (!ok) return;
    setPicked(null);
    router.refresh();
  });
  const rows = picked && typeof picked === "object" && "rows" in picked ? picked.rows : null;
  const pick = async (file: File | undefined) => {
    reset();
    if (!file) return setPicked(null);
    setPicked("reading");
    setPicked(await read(file));
  };
  const failure = result && !result.ok ? (result.error === "invalid" ? "file_invalid" : result.error) : picked && typeof picked === "object" && "error" in picked ? picked.error : null;
  return (
    <SectionCard icon={FileSpreadsheet} title={t("title")} description={t("body")}>
      <form onSubmit={onSubmitFields((field) => rows && run(siteId, { currency: field("currency"), rows }))} className="flex flex-col gap-4">
        <FieldRow>
          <Field label={t("pick")} htmlFor="products-file">
            <input id="products-file" type="file" accept={SHEET_EXTENSIONS.join(",")} onChange={(event) => void pick(event.target.files?.[0])} className="min-h-11 w-full text-[13px] file:me-3 file:h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-(--s-fill) file:px-4 file:font-bold file:text-(--s-ink)" />
          </Field>
          <Field label={t("currency")} htmlFor="currency">
            <SelectInput id="currency" name="currency" defaultValue={currency in STORE_CURRENCIES ? currency : "EGP"}>
              {Object.keys(STORE_CURRENCIES).map((code) => (
                <option key={code}>{code}</option>
              ))}
            </SelectInput>
          </Field>
        </FieldRow>
        <div aria-live="polite" className="flex flex-col gap-2 empty:hidden">
          {picked === "reading" && <p className="text-[13px] text-(--s-muted)">{t("reading")}</p>}
          {picked === "columns" && <Note tone="amber">{t("columns")}</Note>}
          {rows && <Note>{`${t("ready", { count: rows.length })}${replaces ? ` · ${t("replaces")}` : ""}`}</Note>}
          {result?.ok && (
            <Note tone="success" icon={CheckCircle2}>
              {[t("added", { count: result.added }), result.skipped > 0 && t("skipped", { count: result.skipped }), result.left > 0 && t("left", { count: result.left })].filter(Boolean).join(" ")}
            </Note>
          )}
        </div>
        <SetupErrorNote error={failure} />
        <Button type="submit" variant="solid" disabled={!rows || pending} aria-busy={pending} className="self-start">
          {t("submit")}
        </Button>
      </form>
    </SectionCard>
  );
}
