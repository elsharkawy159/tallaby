"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { MessageCircleQuestion, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { KnowledgeEntry } from "@workspace/chat-agent/knowledge";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { EmptyState, IconButton, Note, Row, Rows, SectionCard, SellerButton, Tag } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { AnswerModal, type AnswerDraft } from "./answer-modal.client";
import { deleteChatAnswer } from "./tallaby-chat.server";

const NEW: AnswerDraft = { id: null, question: "", answer: "", isButton: false };

/** The seller's own questions and answers. `max` is null for a staff member, who doesn't see the plan. */
export function ChatQuestions({ storeId, answers, max, readOnly }: { storeId: string; answers: KnowledgeEntry[]; max: number | null; readOnly: boolean }) {
  const t = useTranslations("tallabyChatApp");
  const router = useRouter();
  const [editing, setEditing] = useState<AnswerDraft | null>(null);
  const [deleting, setDeleting] = useState<KnowledgeEntry | null>(null);
  const [isDeleting, startDeleting] = useTransition();
  const full = max !== null && answers.length >= max;

  const remove = (id: string) =>
    startDeleting(async () => {
      const result = await deleteChatAnswer(storeId, id);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setDeleting(null);
      toast.success(t("questions.deleted"));
      router.refresh();
    });

  const add = !readOnly && (
    <SellerButton disabled={full} onClick={() => setEditing(NEW)}>
      <Plus aria-hidden />
      {t("questions.add")}
    </SellerButton>
  );

  return (
    <SectionCard icon={MessageCircleQuestion} title={t("questions.title")} description={t("questions.description")} action={answers.length > 0 && add}>
      {full && <Note tone="amber">{t("errors.limit")}</Note>}
      {answers.length === 0 ? (
        <EmptyState icon={MessageCircleQuestion} title={t("questions.empty")} description={t("questions.emptyBody")} action={add} />
      ) : (
        <>
          <Rows>
            {answers.map((entry) => (
              <Row
                key={entry.id}
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    <bdi className="min-w-0 break-words">{entry.question}</bdi>
                    {entry.isButton && <Tag tone="info">{t("questions.buttonTag")}</Tag>}
                  </span>
                }
                description={<bdi className="line-clamp-2 break-words">{entry.answer}</bdi>}
                end={
                  !readOnly && (
                    <span className="flex gap-1">
                      <IconButton aria-label={t("questions.editOne", { question: entry.question })} onClick={() => setEditing(entry)}>
                        <Pencil aria-hidden />
                      </IconButton>
                      <IconButton aria-label={t("questions.deleteOne", { question: entry.question })} onClick={() => setDeleting(entry)}>
                        <Trash2 aria-hidden />
                      </IconButton>
                    </span>
                  )
                }
              />
            ))}
          </Rows>
          {max !== null && <p className="text-xs text-(--s-faint)">{t("questions.count", { used: answers.length, max })}</p>}
        </>
      )}
      {editing && (
        <AnswerModal
          key={editing.id ?? "new"}
          storeId={storeId}
          entry={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}
      <ConfirmActionDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t("questions.deleteTitle")}
        description={deleting?.question}
        confirmLabel={t("questions.delete")}
        destructive
        pending={isDeleting}
        onConfirm={() => deleting && remove(deleting.id)}
      />
    </SectionCard>
  );
}
