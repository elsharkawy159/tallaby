"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { identitySchema, type IdentityInput } from "@workspace/lib/partners";
import { submitId } from "@/actions/identity";
import { ActionErrorNote } from "@/components/action-error.client";
import { useRegionFocus } from "@/components/list-link.client";
import { Button, Field, FieldRow, invalidProps, SelectInput, TextInput } from "@/components/ui";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

type IdType = IdentityInput["idType"];

export function IdentityForm() {
  const t = useTranslations("payouts.identity");
  const { id, isWrong, accepts, onInput } = useFields();
  const [idType, setIdType] = useState<IdType>("national_id");
  const region = useRegionFocus();
  const { pending, result, run } = useServerAction(submitId, { error: "generic" }, ({ error }) => {
    if (error) return;
    toast.success(t("sent"));
    region.focus();
  });

  const submit = onSubmitFields((field, form) => {
    const input = { legalName: field("legalName"), idType, idNumber: field("idNumber") };
    if (!accepts(identitySchema, input, form)) return;
    region.hold(form);
    run(input);
  });
  const nameError = isWrong("legalName") && t("invalid.legalName");
  const numberError = isWrong("idNumber") && t(`invalid.${idType}`);

  return (
    <form method="post" noValidate onSubmit={submit} onInput={onInput} className="flex flex-col gap-4">
      <Field label={t("legalName")} htmlFor={id("legalName")} note={t("legalNameNote")} error={nameError}>
        <TextInput id={id("legalName")} name="legalName" autoComplete="name" maxLength={200} {...invalidProps(id("legalName"), nameError)} />
      </Field>
      <FieldRow>
        <Field label={t("type")} htmlFor={id("idType")}>
          <SelectInput id={id("idType")} name="idType" value={idType} onChange={(event) => setIdType(event.target.value as IdType)}>
            <option value="national_id">{t("national_id")}</option>
            <option value="passport">{t("passport")}</option>
          </SelectInput>
        </Field>
        <Field label={t(`${idType}Number`)} htmlFor={id("idNumber")} error={numberError}>
          <TextInput id={id("idNumber")} name="idNumber" dir="ltr" inputMode={idType === "national_id" ? "numeric" : "text"} autoComplete="off" maxLength={40} className="rtl:text-right" {...invalidProps(id("idNumber"), numberError)} />
        </Field>
      </FieldRow>
      <ActionErrorNote error={result?.error} />
      <Button type="submit" disabled={pending} aria-busy={pending} className="self-start">
        {t("submit")}
      </Button>
    </form>
  );
}
