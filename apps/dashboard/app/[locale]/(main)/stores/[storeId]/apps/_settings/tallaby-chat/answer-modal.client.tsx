"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { ANSWER_MAX, MAX_BUTTONS, QUESTION_MAX } from "@workspace/chat-agent/knowledge";
import { Field, Modal, SellerButton, TextArea, TextInput, Toggle } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { saveChatAnswer } from "./tallaby-chat.server";

export type AnswerDraft = { id: string | null; question: string; answer: string; isButton: boolean };

/** Adds or changes one of the seller's answers. Give it a `key` per entry, so each opens with its own text. */
export function AnswerModal({ storeId, entry, onClose, onSaved }: { storeId: string; entry: AnswerDraft; onClose: () => void; onSaved: () => void }) {
  const t = useTranslations("tallabyChatApp");
  const [draft, setDraft] = useState({ ...entry, question: entry.question.slice(0, QUESTION_MAX) });
  const [isSaving, startSaving] = useTransition();
  const ready = draft.question.trim() !== "" && draft.answer.trim() !== "";

  const save = () =>
    startSaving(async () => {
      const { id, ...input } = draft;
      const result = await saveChatAnswer(storeId, input, id);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(t("questions.saved"));
      onSaved();
    });

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !isSaving && onClose()}
      title={t(entry.id ? "questions.edit" : "questions.add")}
      footer={
        <>
          <SellerButton variant="outline" disabled={isSaving} onClick={onClose}>
            {t("cancel")}
          </SellerButton>
          <SellerButton disabled={!ready || isSaving} onClick={save}>
            {isSaving && <LoaderCircle className="animate-spin" aria-hidden />}
            {t("questions.save")}
          </SellerButton>
        </>
      }
    >
      <Field label={t("questions.question")} htmlFor="chat-question" hint={`${draft.question.length}/${QUESTION_MAX}`}>
        <TextInput id="chat-question" dir="auto" maxLength={QUESTION_MAX} placeholder={t("questions.questionPlaceholder")} value={draft.question} onChange={(event) => setDraft({ ...draft, question: event.target.value })} />
      </Field>
      <Field label={t("questions.answer")} htmlFor="chat-answer" hint={`${draft.answer.length}/${ANSWER_MAX}`}>
        <TextArea id="chat-answer" dir="auto" rows={5} maxLength={ANSWER_MAX} placeholder={t("questions.answerPlaceholder")} value={draft.answer} onChange={(event) => setDraft({ ...draft, answer: event.target.value })} />
      </Field>
      <Toggle
        checked={draft.isButton}
        onCheckedChange={(isButton) => setDraft({ ...draft, isButton })}
        label={
          <span className="flex flex-col">
            <b className="text-(length:--s-fs-md) text-(--s-ink)">{t("questions.button")}</b>
            <small className="text-xs text-(--s-subtle)">{t("questions.buttonNote", { count: MAX_BUTTONS })}</small>
          </span>
        }
      />
    </Modal>
  );
}
