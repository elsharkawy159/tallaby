"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { partnerPayoutSchema } from "@workspace/lib/partners";
import type { SavedAccount } from "@workspace/lib/partners/server";
import { toPiastres, type PayoutMethod } from "@workspace/lib/referrals";
import { requestPayout } from "@/actions/payouts";
import { ActionErrorNote } from "@/components/action-error.client";
import { useRegionFocus } from "@/components/list-link.client";
import { SavedAccountText } from "@/components/saved-account";
import { Button, Field, FieldRow, invalidProps, SelectInput, TextInput } from "@/components/ui";
import { formatEgp } from "@/lib/i18n/format.lib";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

/** Asks for the whole balance, to the saved account or a new one. The saved one is here masked only: changing it means typing it again. */
export function WithdrawForm({ amount, saved, savedKey, legalName }: { amount: string; saved: SavedAccount | null; savedKey: string | null; legalName: string | null }) {
  const t = useTranslations("payouts.withdraw");
  const locale = useLocale();
  const { id, isWrong, accepts, onInput } = useFields();
  const holderId = id("holderName");
  const [changing, setChanging] = useState(false);
  const [method, setMethod] = useState<PayoutMethod>(saved?.method ?? "bank");
  const region = useRegionFocus();
  const { pending, result, run, reset } = useServerAction(requestPayout, { error: "generic" }, (answer) => {
    // The name is what they must correct, so its field opens.
    if (answer.error === "name_mismatch") return setChanging(true);
    // The form gives way to the reason.
    if (answer.error === "suspended") return region.focus();
    if (answer.error) return;
    toast.success(t("sent", { amount: formatEgp(toPiastres(answer.amount), locale) }));
    region.focus();
  });
  const offered = savedKey !== null && saved;
  const typing = changing || !offered;
  useEffect(() => {
    if (result?.error === "name_mismatch") document.getElementById(holderId)?.focus();
  }, [result, holderId]);

  const submit = onSubmitFields((field, form) => {
    const holderName = field("holderName");
    const input = !typing
      ? { saved: savedKey }
      : method === "bank"
        ? { method, holderName, bankName: field("bankName"), accountNumber: field("accountNumber") }
        : { method, holderName, phone: field("phone") };
    if (typing && !accepts(partnerPayoutSchema, input, form)) return;
    region.hold(form);
    run(input);
  });
  const otherName = result?.error === "name_mismatch" && legalName !== null;
  const matchText = legalName !== null && t.rich("holderMatch", { name: () => <bdi className="font-bold">{legalName}</bdi> });
  const holderError = isWrong("holderName") ? t("invalid.holderName") : otherName && matchText;
  const errorOf = (name: "bankName" | "accountNumber" | "phone") => isWrong(name) && t(`invalid.${name}`);
  const error = result?.error;

  return (
    <form method="post" noValidate onSubmit={submit} onInput={onInput} className="flex flex-col gap-4">
      {typing ? (
        <>
          <Field label={t("method")} htmlFor={id("method")}>
            <SelectInput id={id("method")} name="method" value={method} onChange={(event) => setMethod(event.target.value as PayoutMethod)}>
              <option value="bank">{t("bank")}</option>
              <option value="vodafone_cash">{t("vodafone_cash")}</option>
            </SelectInput>
          </Field>
          <Field label={t("holderName")} htmlFor={holderId} note={matchText || t("holderNote")} error={holderError}>
            <TextInput id={holderId} name="holderName" autoComplete="name" maxLength={100} defaultValue={saved?.holderName ?? legalName ?? ""} {...invalidProps(holderId, holderError)} />
          </Field>
          {method === "bank" ? (
            <FieldRow>
              <Field label={t("bankName")} htmlFor={id("bankName")} error={errorOf("bankName")}>
                <TextInput id={id("bankName")} name="bankName" autoComplete="off" maxLength={100} defaultValue={saved?.bankName ?? ""} {...invalidProps(id("bankName"), errorOf("bankName"))} />
              </Field>
              <Field label={t("accountNumber")} htmlFor={id("accountNumber")} error={errorOf("accountNumber")}>
                <TextInput id={id("accountNumber")} name="accountNumber" dir="ltr" autoComplete="off" autoCapitalize="characters" maxLength={60} className="rtl:text-right" {...invalidProps(id("accountNumber"), errorOf("accountNumber"))} />
              </Field>
            </FieldRow>
          ) : (
            <Field label={t("phone")} htmlFor={id("phone")} error={errorOf("phone")}>
              <TextInput id={id("phone")} name="phone" type="tel" dir="ltr" autoComplete="off" maxLength={40} className="rtl:text-right" {...invalidProps(id("phone"), errorOf("phone"))} />
            </Field>
          )}
        </>
      ) : (
        <div>
          <p className="mb-1.5 text-(length:--s-fs-md) font-bold text-(--s-text)">{t("saved")}</p>
          <SavedAccountText account={offered} />
        </div>
      )}
      <ActionErrorNote error={otherName ? null : error} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending} aria-busy={pending}>
          {t("submit", { amount })}
        </Button>
        {offered && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => {
              setChanging(!changing);
              reset();
            }}
          >
            {t(changing ? "keep" : "change")}
          </Button>
        )}
      </div>
    </form>
  );
}
