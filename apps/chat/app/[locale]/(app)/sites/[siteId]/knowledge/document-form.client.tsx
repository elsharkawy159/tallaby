"use client";

import { useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { DOCUMENT_CHARS } from "@workspace/chat-agent/documents";
import { addDocument } from "@/actions/site";
import { SetupErrorNote } from "@/components/setup/setup-error.client";
import { Button, Field, fieldClass, Note } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { DOCUMENT_EXTENSIONS, readDocument, type ReadDocument } from "@/lib/documents/read-document.client";
import { useServerAction } from "@/lib/use-server-action.client";

/** Pick a file, look at its text, correct it, save. Only the text is sent. */
export function DocumentForm({ siteId }: { siteId: string }) {
  const t = useTranslations("manage.knowledge");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [read, setRead] = useState<ReadDocument | "reading" | null>(null);
  const [text, setText] = useState("");
  const { pending, result, run, reset } = useServerAction(addDocument, { ok: false, error: "generic" }, ({ ok }) => {
    if (!ok) return;
    setRead(null);
    if (input.current) input.current.value = "";
    router.refresh();
  });
  const pick = async (file: File | undefined) => {
    reset();
    if (!file) return setRead(null);
    setRead("reading");
    const found = await readDocument(file);
    // Another file may have been picked meanwhile.
    if (input.current?.files?.[0] !== file) return;
    setRead(found);
    if (found.ok) setText(found.document.text);
  };
  const ready = read !== "reading" && read?.ok ? read : null;
  const failure = result && !result.ok ? result.error : read !== "reading" && read && !read.ok ? read.error : null;
  return (
    <div className="flex flex-col gap-3">
      <Field label={t("pick")} htmlFor="document" note={t("pickNote")}>
        <input ref={input} id="document" type="file" accept={DOCUMENT_EXTENSIONS} onChange={(event) => void pick(event.target.files?.[0])} className="min-h-11 w-full text-[13px] file:me-3 file:h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-(--s-fill) file:px-4 file:font-bold file:text-(--s-ink)" />
      </Field>
      <div aria-live="polite" className="flex flex-col gap-2 empty:hidden">
        {read === "reading" && <p className="text-[13px] text-(--s-muted)">{t("readingFile")}</p>}
        {ready?.cut && <Note tone="amber">{t("cut")}</Note>}
        {result?.ok && (
          <Note tone="success" icon={CheckCircle2}>
            {t(result.bothLanguages ? "documentSaved" : "documentSavedOne")}
          </Note>
        )}
      </div>
      {ready && (
        <>
          <Field label={t("text")} htmlFor="document-text" note={t("textNote")}>
            <textarea id="document-text" dir="auto" value={text} onChange={(event) => setText(event.target.value)} maxLength={DOCUMENT_CHARS} rows={10} className={`${fieldClass} h-auto py-2.5 leading-[1.8]`} />
          </Field>
          <Button variant="solid" className="self-start" disabled={pending || !text.trim()} aria-busy={pending} onClick={() => run(siteId, { ...ready.document, text })}>
            {t(pending ? "saving" : "saveDocument")}
          </Button>
        </>
      )}
      <SetupErrorNote error={failure} />
    </div>
  );
}
