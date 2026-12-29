"use client";

import { useTranslations } from "next-intl";
import { DEAL_DETAILS_MAX, DEAL_DETAILS_MIN, TALENT_MAX_FILES, talentRequestSchema, type FreelancerCurrency } from "@workspace/lib/freelancers";
import { requestService } from "@/actions/deals";
import { ActionErrorNote } from "@/components/action-error.client";
import { AmountFields } from "@/components/deals/deal-fields.client";
import { FilesField } from "@/components/file-picker.client";
import { Button, Field, FieldRow, invalidProps, TextArea } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { useFields } from "@/lib/use-fields.client";
import { useFiles } from "@/lib/use-files.client";
import { useMessageId } from "@/lib/use-message-id.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

/** What the client needs. It reaches the freelancer as a message, so the answer comes in the same conversation. */
export function RequestForm({ serviceId }: { serviceId: string }) {
  const t = useTranslations("deals");
  const tInvalid = useTranslations("invalid");
  const tCommon = useTranslations("common");
  const tProposals = useTranslations("proposals");
  const router = useRouter();
  const fields = useFields();
  const { id, isWrong, accepts, onInput } = fields;
  const files = useFiles([], TALENT_MAX_FILES);
  const messageId = useMessageId();
  const { pending, result, run } = useServerAction(requestService, { error: "generic" }, (answer) => {
    if (answer.error === null) router.replace(`/dashboard/messages/${answer.conversationId}`);
  });
  const submit = onSubmitFields((field, form) => {
    const content = { serviceId, details: field("details"), budget: field("budget"), currency: field("currency") as FreelancerCurrency, fileIds: files.ids };
    const input = { id: messageId(content), ...content };
    if (accepts(talentRequestSchema, input, form)) run(input);
  });
  const detailsError = isWrong("details") && tInvalid("description", { min: DEAL_DETAILS_MIN, max: DEAL_DETAILS_MAX });
  return (
    <form method="post" noValidate onSubmit={submit} onInput={onInput} className="flex flex-col gap-5 border-t border-(--s-line) p-(--s-pad-card) max-[600px]:p-4">
      <Field label={t("request.details")} htmlFor={id("details")} note={t("request.detailsNote")} error={detailsError}>
        <TextArea id={id("details")} name="details" dir="auto" rows={6} autoFocus placeholder={t("request.detailsPlaceholder")} maxLength={DEAL_DETAILS_MAX} {...invalidProps(id("details"), detailsError)} />
      </Field>
      <FieldRow>
        <AmountFields name="budget" label={t("request.budget")} hint={tCommon("optional")} fields={fields} />
      </FieldRow>
      <FilesField files={files} />
      <ActionErrorNote client result={result} title={t("request.notSent")} />
      <p className="text-xs leading-[1.7] text-pretty text-(--s-subtle)">
        {t("request.next")} {t("direct")}
      </p>
      <Button type="submit" size="wide" disabled={pending || files.uploading} aria-busy={pending}>
        {pending ? tProposals("sending") : t("request.send")}
      </Button>
    </form>
  );
}
