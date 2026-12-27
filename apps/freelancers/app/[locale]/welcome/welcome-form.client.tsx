"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FREELANCER_JOB_MAX, FREELANCER_JOB_MIN, FREELANCER_NAME_MAX, FREELANCER_NAME_MIN, freelancerWelcomeSchema } from "@workspace/lib/freelancers";
import { createProfile } from "@/actions/profile";
import { ActionErrorNote } from "@/components/action-error.client";
import { Button, Field, invalidProps, SelectInput, TextInput } from "@/components/ui";
import { PhoneField } from "@/components/ui/phone-field.client";
import type { CountryOption } from "@/lib/countries.server";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

export function WelcomeForm({ countries, country }: { countries: CountryOption[]; country: string }) {
  const t = useTranslations("fields");
  const tWelcome = useTranslations("welcome");
  const tInvalid = useTranslations("invalid");
  const { id, isWrong, accepts, onInput } = useFields();
  const { pending, result, run } = useServerAction(createProfile, { error: "generic" });
  const [picked, setPicked] = useState(country);
  const [whatsapp, setWhatsapp] = useState("");

  const submit = onSubmitFields((field, form) => {
    const input = { displayName: field("displayName"), jobTitle: field("jobTitle"), country: picked, whatsapp };
    if (accepts(freelancerWelcomeSchema, input, form)) run(input);
  });
  const nameError = isWrong("displayName") && tInvalid("displayName", { min: FREELANCER_NAME_MIN, max: FREELANCER_NAME_MAX });
  const jobError = isWrong("jobTitle") && tInvalid("jobTitle", { min: FREELANCER_JOB_MIN, max: FREELANCER_JOB_MAX });
  const countryError = isWrong("country") && tInvalid("country");
  const phoneError = isWrong("whatsapp") && tInvalid("whatsapp");

  return (
    <form method="post" noValidate onSubmit={submit} onInput={onInput} className="flex flex-col gap-4">
      <Field label={t("name")} htmlFor={id("displayName")} note={t("nameNote")} error={nameError}>
        <TextInput id={id("displayName")} name="displayName" autoComplete="name" maxLength={FREELANCER_NAME_MAX} {...invalidProps(id("displayName"), nameError)} />
      </Field>
      <Field label={t("jobTitle")} htmlFor={id("jobTitle")} error={jobError}>
        <TextInput id={id("jobTitle")} name="jobTitle" autoComplete="organization-title" placeholder={t("jobTitlePlaceholder")} maxLength={FREELANCER_JOB_MAX} {...invalidProps(id("jobTitle"), jobError)} />
      </Field>
      <Field label={t("country")} htmlFor={id("country")} error={countryError}>
        <SelectInput id={id("country")} name="country" autoComplete="country" value={picked} onChange={(event) => setPicked(event.target.value)} {...invalidProps(id("country"), countryError)}>
          {countries.map((option) => (
            <option key={option.code} value={option.code}>
              {option.name}
            </option>
          ))}
        </SelectInput>
      </Field>
      <Field label={t("whatsapp")} htmlFor={id("whatsapp")} note={t("whatsappNote")} error={phoneError}>
        <PhoneField id={id("whatsapp")} name="whatsapp" defaultCountry={picked} onValueChange={setWhatsapp} {...invalidProps(id("whatsapp"), phoneError)} />
      </Field>
      <ActionErrorNote error={result?.error} />
      <Button type="submit" size="wide" disabled={pending} aria-busy={pending}>
        {tWelcome("submit")}
      </Button>
    </form>
  );
}
