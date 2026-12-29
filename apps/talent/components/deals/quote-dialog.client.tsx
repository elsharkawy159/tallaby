"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { DEAL_DETAILS_MAX, DEAL_DETAILS_MIN, JOB_DAYS_MAX, QUOTE_TITLE_MAX, QUOTE_TITLE_MIN, TALENT_MAX_FILES, talentQuoteSchema, talentToday, type FreelancerCurrency } from "@workspace/lib/freelancers";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { sendQuote } from "@/actions/deals";
import { ActionErrorNote } from "@/components/action-error.client";
import { FilesField } from "@/components/file-picker.client";
import { Button, Field, FieldRow, invalidProps, TextArea, TextInput } from "@/components/ui";
import { typedNumber } from "@/lib/typed.lib";
import { useFields } from "@/lib/use-fields.client";
import { useFiles } from "@/lib/use-files.client";
import { useMessageId } from "@/lib/use-message-id.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";
import { AmountFields } from "./deal-fields.client";

/** What a quote starts from: a request it answers, or nothing. */
export type QuoteStart = { requestId: string | null; title: string; currency: FreelancerCurrency };

/** A price for the other person of a conversation. It is checked like a message and arrives as one. */
export function QuoteDialog({ conversationId, start, onClose, onSent }: { conversationId: string; /** Null: closed. */ start: QuoteStart | null; onClose: () => void; onSent: () => void }) {
  const t = useTranslations("deals");
  const tCommon = useTranslations("common");
  return (
    <Dialog open={start !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={tCommon("close")} className="flex max-h-[92dvh] flex-col gap-4 overflow-y-auto sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="text-(length:--s-fs-head) font-bold text-(--s-ink)">{t("quote.new")}</DialogTitle>
          <DialogDescription className="text-[13px] leading-[1.7]">{t("quote.newBody")}</DialogDescription>
        </DialogHeader>
        {start && <QuoteForm conversationId={conversationId} start={start} onSent={onSent} />}
      </DialogContent>
    </Dialog>
  );
}

function QuoteForm({ conversationId, start, onSent }: { conversationId: string; start: QuoteStart; onSent: () => void }) {
  const t = useTranslations("deals");
  const tFields = useTranslations("fields");
  const tInvalid = useTranslations("invalid");
  const tProposals = useTranslations("proposals");
  const tCommon = useTranslations("common");
  const tChat = useTranslations("chat");
  const fields = useFields();
  const { id, isWrong, accepts, onInput } = fields;
  const files = useFiles([], TALENT_MAX_FILES);
  const messageId = useMessageId();
  const { pending, result, run } = useServerAction(sendQuote, { error: "generic" }, (answer) => {
    if (answer.error) return;
    toast.success(t("quote.sentToast"));
    onSent();
  });
  const submit = onSubmitFields((field, form) => {
    const content = {
      conversationId,
      requestId: start.requestId,
      title: field("title"),
      details: field("details"),
      price: field("price"),
      currency: field("currency") as FreelancerCurrency,
      deliveryDays: typedNumber(field("deliveryDays")) ?? 0,
      validUntil: field("validUntil"),
      fileIds: files.ids,
    };
    const input = { id: messageId(content), ...content };
    if (accepts(talentQuoteSchema.refine(({ validUntil }) => !validUntil || validUntil >= talentToday(), { path: ["validUntil"] }), input, form)) run(input);
  });
  const titleError = isWrong("title") && tInvalid("title", { min: QUOTE_TITLE_MIN, max: QUOTE_TITLE_MAX });
  const detailsError = isWrong("details") && tInvalid("description", { min: DEAL_DETAILS_MIN, max: DEAL_DETAILS_MAX });
  const daysError = isWrong("deliveryDays") && tInvalid("workDays", { max: JOB_DAYS_MAX });
  const untilError = isWrong("validUntil") && tInvalid("validUntil");
  return (
    <form method="post" noValidate onSubmit={submit} onInput={onInput} className="flex flex-col gap-4">
      <Field label={t("quote.title")} htmlFor={id("title")} error={titleError}>
        <TextInput id={id("title")} name="title" dir="auto" autoComplete="off" defaultValue={start.title} maxLength={QUOTE_TITLE_MAX} {...invalidProps(id("title"), titleError)} />
      </Field>
      <Field label={t("quote.details")} htmlFor={id("details")} error={detailsError}>
        <TextArea id={id("details")} name="details" dir="auto" rows={5} placeholder={t("quote.detailsPlaceholder")} maxLength={DEAL_DETAILS_MAX} {...invalidProps(id("details"), detailsError)} />
      </Field>
      <FieldRow>
        <AmountFields name="price" label={tProposals("price")} fields={fields} currency={start.currency} />
      </FieldRow>
      <FieldRow>
        <Field label={tFields("deliveryDays")} htmlFor={id("deliveryDays")} error={daysError}>
          <TextInput id={id("deliveryDays")} name="deliveryDays" inputMode="numeric" autoComplete="off" dir="ltr" maxLength={5} placeholder="7" className="rtl:text-right" {...invalidProps(id("deliveryDays"), daysError)} />
        </Field>
        <Field label={tProposals("validUntil")} htmlFor={id("validUntil")} hint={tCommon("optional")} error={untilError}>
          <TextInput id={id("validUntil")} name="validUntil" type="date" min={talentToday()} {...invalidProps(id("validUntil"), untilError)} />
        </Field>
      </FieldRow>
      <FilesField files={files} />
      <ActionErrorNote client result={result} title={tChat("notSent")} />
      <p className="text-xs leading-[1.7] text-pretty text-(--s-subtle)">{t("direct")}</p>
      <Button type="submit" disabled={pending || files.uploading} aria-busy={pending}>
        {pending ? tProposals("sending") : t("quote.send")}
      </Button>
    </form>
  );
}
