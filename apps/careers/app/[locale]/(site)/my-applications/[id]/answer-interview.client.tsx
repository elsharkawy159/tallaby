"use client";

import { useState } from "react";
import { AlertCircle, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { answerInterview, type CandidateResult } from "@/actions/candidate";
import { Button, Field, Note, TextArea } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

const FAILED: CandidateResult = { error: "generic" };

/** "I'll be there", or a line about which time suits them. Either can still change. */
export function AnswerInterview({ id, sequence, reply }: { id: string; sequence: number; reply: "confirmed" | "change" | null }) {
  const t = useTranslations("own.interview");
  const tErrors = useTranslations("own.errors");
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const { pending, result, run } = useServerAction(answerInterview, FAILED, ({ error }) => {
    if (!error || error === "changed") router.refresh();
  });
  return (
    <div className="flex flex-col gap-3">
      {reply === "change" && !asking && <p className="text-[13px] text-(--s-muted)">{t("asked")}</p>}
      {asking ? (
        <form method="post" onSubmit={onSubmitFields((field) => run({ id, sequence, reply: "change", note: field("note") }))} className="flex flex-col gap-3">
          <Field label={t("which")} htmlFor={`note-${id}`}>
            <TextArea id={`note-${id}`} name="note" dir="auto" required maxLength={500} className="min-h-20" />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="solid" disabled={pending}>
              {t("sendAsk")}
            </Button>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setAsking(false)}>
              {t("back")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {reply !== "confirmed" && (
            <Button variant="solid" disabled={pending} onClick={() => run({ id, sequence, reply: "confirmed", note: "" })}>
              <Check aria-hidden />
              {t("confirm")}
            </Button>
          )}
          <Button variant="outline" disabled={pending} onClick={() => setAsking(true)}>
            {t("ask")}
          </Button>
        </div>
      )}
      {result?.error && (
        <Note role="alert" tone="danger" icon={AlertCircle}>
          {tErrors(result.error)}
        </Note>
      )}
    </div>
  );
}
