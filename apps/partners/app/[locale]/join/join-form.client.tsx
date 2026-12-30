"use client";

import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { joinSchema } from "@workspace/lib/partners";
import { join } from "@/actions/join";
import { Button, Field, invalidProps, Note, TextInput } from "@/components/ui";
import { PhoneField } from "@/components/ui/phone-field.client";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

const termsOnly = joinSchema.pick({ acceptTerms: true });

/** `details`: the name and phone too, for someone we don't have them from. */
export function JoinForm({ details, country, terms }: { details: boolean; country: string; terms: React.ReactNode }) {
  const t = useTranslations("join");
  const tErrors = useTranslations("errors");
  const { id, isWrong, accepts, onInput } = useFields();
  const { pending, result, run } = useServerAction(join, { error: "generic" });
  const [phone, setPhone] = useState("");

  const submit = onSubmitFields((field, form) => {
    const acceptTerms = field("acceptTerms") === "on";
    const input = details ? { name: field("name"), phone, acceptTerms } : { acceptTerms };
    if (accepts(details ? joinSchema : termsOnly, input, form)) run(input);
  });
  const nameError = isWrong("name") && t("invalid.name");
  const phoneError = isWrong("phone") && t("invalid.phone");
  const termsError = isWrong("acceptTerms") && t("invalid.terms");

  return (
    <form method="post" noValidate onSubmit={submit} onInput={onInput} className="flex flex-col gap-4">
      {details && (
        <>
          <Field label={t("name")} htmlFor={id("name")} error={nameError}>
            <TextInput id={id("name")} name="name" autoComplete="name" maxLength={100} {...invalidProps(id("name"), nameError)} />
          </Field>
          <Field label={t("phone")} htmlFor={id("phone")} note={t("phoneNote")} error={phoneError}>
            <PhoneField id={id("phone")} name="phone" defaultCountry={country} onValueChange={setPhone} {...invalidProps(id("phone"), phoneError)} />
          </Field>
        </>
      )}
      {terms}
      <div>
        <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-[13.5px] font-semibold text-(--s-text)">
          <input type="checkbox" id={id("acceptTerms")} name="acceptTerms" className="size-5 shrink-0 cursor-pointer accent-(--s-primary)" {...invalidProps(id("acceptTerms"), termsError)} />
          {t("accept")}
        </label>
        {termsError && (
          <p id={`${id("acceptTerms")}-error`} role="alert" className="text-xs font-semibold text-destructive">
            {termsError}
          </p>
        )}
      </div>
      {result?.error && (
        <Note role="alert" tone="danger" icon={AlertCircle}>
          {tErrors(result.error)}
        </Note>
      )}
      <Button type="submit" size="wide" disabled={pending} aria-busy={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
