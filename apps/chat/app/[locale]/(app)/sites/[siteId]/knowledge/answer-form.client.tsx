"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ANSWER_MAX, QUESTION_MAX } from "@workspace/chat-agent/knowledge";
import { saveAnswer } from "@/actions/site";
import { SetupErrorNote } from "@/components/setup/setup-error.client";
import { Button, Field, fieldClass, TextInput, Toggle } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

type Props = { siteId: string; label: string; id?: string; question?: string; answer?: string; isButton?: boolean; turnId?: string };

/** A button that opens the form in its place. */
export function AnswerForm({ siteId, label, id, question = "", answer = "", isButton = false, turnId }: Props) {
  const t = useTranslations("manage.knowledge");
  const router = useRouter();
  const key = useId();
  const [open, setOpen] = useState(false);
  const { pending, result, run, reset } = useServerAction(saveAnswer, { ok: false, error: "generic" }, ({ ok }) => {
    if (!ok) return;
    setOpen(false);
    router.refresh();
  });
  if (!open)
    return (
      <Button variant={id ? "mini" : "solid"} size="sm" className="self-start" onClick={() => (reset(), setOpen(true))}>
        {label}
      </Button>
    );
  return (
    <form onSubmit={onSubmitFields((field) => run(siteId, { question: field("question"), answer: field("answer"), isButton: field("isButton") === "on" }, id ?? null, turnId ?? null))} className="flex w-full flex-col gap-3 rounded-2xl border border-(--s-line) p-4">
      <Field label={t("question")} htmlFor={`${key}-q`}>
        <TextInput id={`${key}-q`} name="question" dir="auto" defaultValue={question.slice(0, QUESTION_MAX)} maxLength={QUESTION_MAX} required autoFocus />
      </Field>
      <Field label={t("answerLabel")} htmlFor={`${key}-a`}>
        <textarea id={`${key}-a`} name="answer" dir="auto" defaultValue={answer} maxLength={ANSWER_MAX} required rows={4} className={`${fieldClass} h-auto py-2.5 leading-[1.8]`} />
      </Field>
      <Toggle name="isButton" defaultChecked={isButton} label={t("asButton")} />
      {result && !result.ok && <SetupErrorNote error={result.error} />}
      <div className="flex gap-2">
        <Button type="submit" variant="solid" size="sm" disabled={pending} aria-busy={pending}>
          {t("save")}
        </Button>
        <Button variant="mini" size="sm" onClick={() => setOpen(false)}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
