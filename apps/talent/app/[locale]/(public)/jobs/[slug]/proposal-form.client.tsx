"use client";

import { useState } from "react";
import { Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  FREELANCER_CURRENCIES,
  JOB_DAYS_MAX,
  MILESTONE_TITLE_MAX,
  PROPOSAL_LETTER_MAX,
  PROPOSAL_LETTER_MIN,
  PROPOSAL_MAX_MILESTONES,
  TALENT_MAX_FILES,
  talentProposalSchema,
  talentToday,
  type FreelancerCurrency,
} from "@workspace/lib/freelancers";
import type { OwnProposal } from "@workspace/lib/freelancers/server";
import { sendProposal } from "@/actions/proposals";
import { ActionErrorNote } from "@/components/action-error.client";
import { FilesField } from "@/components/file-picker.client";
import { Button, Card, Field, FieldRow, invalidProps, SelectInput, TextArea, TextInput } from "@/components/ui";
import { typedNumber, typedPrice } from "@/lib/typed.lib";
import { useFiles } from "@/lib/use-files.client";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

let added = 0;
const newStep = (step = { title: "", amount: "" }) => ({ title: step.title, amount: typedPrice(step.amount), key: ++added });

/** A proposal. One that passes the check reaches the client at once; a refused one stays here to be changed. */
export function ProposalForm({ jobId, currency, proposal }: { jobId: string; currency: FreelancerCurrency; /** One the check kept back. */ proposal: OwnProposal | null }) {
  const t = useTranslations("proposals");
  const tFields = useTranslations("fields");
  const tInvalid = useTranslations("invalid");
  const tCurrencies = useTranslations("currencies");
  const tCommon = useTranslations("common");
  const { id, isWrong, accepts, onInput } = useFields();
  const [steps, setSteps] = useState(() => (proposal?.milestones ?? []).map(newStep));
  const files = useFiles(proposal?.files ?? [], TALENT_MAX_FILES);
  const { pending, result, run } = useServerAction(sendProposal, { error: "generic" }, (answer) => {
    if (!answer.error) toast.success(t("sent"));
  });

  const submit = onSubmitFields((field, form) => {
    const input = {
      letter: field("letter"),
      price: field("price"),
      currency: field("currency") as FreelancerCurrency,
      deliveryDays: typedNumber(field("deliveryDays")) ?? 0,
      milestones: steps.filter(({ title, amount }) => title.trim() || amount.trim()).map(({ title, amount }) => ({ title, amount })),
      validUntil: field("validUntil"),
      fileIds: files.ids,
    };
    if (accepts(talentProposalSchema.refine(({ validUntil }) => !validUntil || validUntil >= talentToday(), { path: ["validUntil"] }), input, form)) run(jobId, input);
  });
  const letterError = isWrong("letter") && tInvalid("letter", { min: PROPOSAL_LETTER_MIN, max: PROPOSAL_LETTER_MAX });
  const priceError = isWrong("price") && tInvalid("price");
  const daysError = isWrong("deliveryDays") && tInvalid("workDays", { max: JOB_DAYS_MAX });
  const untilError = isWrong("validUntil") && tInvalid("validUntil");
  const change = (key: number, change: { title?: string; amount?: string }) => setSteps((all) => all.map((step) => (step.key === key ? { ...step, ...change } : step)));

  return (
    <Card>
      <form method="post" noValidate onSubmit={submit} onInput={onInput} className="flex flex-col gap-5 p-(--s-pad-card) max-[600px]:p-4">
        <Field label={t("letter")} htmlFor={id("letter")} note={t("letterNote")} error={letterError}>
          <TextArea id={id("letter")} name="letter" rows={8} dir="auto" placeholder={t("letterPlaceholder")} maxLength={PROPOSAL_LETTER_MAX} defaultValue={proposal?.letter} {...invalidProps(id("letter"), letterError)} />
        </Field>
        <FieldRow className="grid-cols-3">
          <Field label={t("price")} htmlFor={id("price")} error={priceError}>
            <TextInput id={id("price")} name="price" inputMode="decimal" autoComplete="off" dir="ltr" maxLength={20} defaultValue={typedPrice(proposal?.price)} className="rtl:text-right" {...invalidProps(id("price"), priceError)} />
          </Field>
          <Field label={tFields("currency")} htmlFor={id("currency")}>
            <SelectInput id={id("currency")} name="currency" defaultValue={proposal?.currency ?? currency}>
              {FREELANCER_CURRENCIES.map((key) => (
                <option key={key} value={key}>
                  {tCurrencies(key)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={tFields("deliveryDays")} htmlFor={id("deliveryDays")} error={daysError}>
            <TextInput id={id("deliveryDays")} name="deliveryDays" inputMode="numeric" autoComplete="off" dir="ltr" maxLength={5} placeholder="7" defaultValue={proposal?.deliveryDays} className="rtl:text-right" {...invalidProps(id("deliveryDays"), daysError)} />
          </Field>
        </FieldRow>

        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="mb-1 text-(length:--s-fs-md) font-bold text-(--s-text)">
            {t("steps")} <small className="ms-1 text-xs font-medium text-(--s-faint)">{tCommon("optional")}</small>
          </legend>
          <p className="text-xs text-(--s-subtle)">{t("stepsNote")}</p>
          {steps.map((step, index) => (
            <div key={step.key} className="grid grid-cols-[minmax(0,1fr)_130px_auto] items-center gap-2 max-[600px]:grid-cols-[minmax(0,1fr)_96px_auto]">
              <TextInput aria-label={t("stepTitle", { number: index + 1 })} name="milestones" autoComplete="off" placeholder={t("stepPlaceholder")} maxLength={MILESTONE_TITLE_MAX} value={step.title} onChange={(event) => change(step.key, { title: event.target.value })} />
              <TextInput aria-label={t("stepAmount", { number: index + 1 })} name="milestones" inputMode="decimal" autoComplete="off" dir="ltr" maxLength={20} placeholder={t("amount")} value={step.amount} onChange={(event) => change(step.key, { amount: event.target.value })} className="rtl:text-right" />
              <button type="button" aria-label={t("removeStep", { number: index + 1 })} onClick={() => setSteps((all) => all.filter(({ key }) => key !== step.key))} className="grid size-10 cursor-pointer place-items-center rounded-[11px] text-(--s-subtle) hover:text-destructive">
                <Trash2 aria-hidden className="size-4" />
              </button>
            </div>
          ))}
          {isWrong("milestones") && (
            <p role="alert" className="text-xs font-semibold text-destructive">
              {tInvalid("milestones")}
            </p>
          )}
          {steps.length < PROPOSAL_MAX_MILESTONES && (
            <Button variant="outline" size="sm" className="self-start" onClick={() => setSteps((all) => [...all, newStep()])}>
              <Plus aria-hidden />
              {t("addStep")}
            </Button>
          )}
        </fieldset>

        <Field label={t("validUntil")} htmlFor={id("validUntil")} hint={tCommon("optional")} note={t("validUntilNote")} error={untilError} className="max-w-[260px]">
          <TextInput id={id("validUntil")} name="validUntil" type="date" min={talentToday()} defaultValue={proposal?.validUntil ?? ""} {...invalidProps(id("validUntil"), untilError)} />
        </Field>

        <FilesField files={files} />

        <p className="flex items-start gap-2 border-t border-(--s-line-soft) pt-4 text-xs leading-[1.7] text-(--s-muted)">
          <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-(--s-subtle)" />
          <span>
            {t("deal")} {t("afterAccept")}
          </span>
        </p>
        {/* What the check refused is told above the form, where it stays after a reload. */}
        {result?.error === "text_blocked" ? (
          <a href="#proposal" role="alert" className="text-[13px] font-semibold text-destructive underline underline-offset-4">
            {t("notSent")}
          </a>
        ) : (
          <ActionErrorNote result={result} />
        )}
        <Button type="submit" disabled={pending || files.uploading} aria-busy={pending} className="self-start max-[600px]:w-full">
          {pending ? t("sending") : t(proposal ? "sendAgain" : "submit")}
        </Button>
      </form>
    </Card>
  );
}
