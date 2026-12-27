"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FREELANCER_JOB_MAX, FREELANCER_JOB_MIN, FREELANCER_NAME_MAX, FREELANCER_NAME_MIN, freelancerWelcomeSchema } from "@workspace/lib/freelancers";
import { createProfile } from "@/actions/profile";
import { ActionErrorNote } from "@/components/action-error.client";
import { Button, Field, invalidProps, SelectInput, TextInput } from "@/components/ui";
import { PhoneField } from "@/components/ui/phone-field.client";
import type { CountryOption } from "@/lib/countries.server";
import { fieldErrors } from "@/lib/field-errors.lib";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

export function WelcomeForm({ countries, country }: { countries: CountryOption[]; country: string }) {
  const t = useTranslations("fields");
  const tWelcome = useTranslations("welcome");
  const tInvalid = useTranslations("invalid");
  const { pending, result, run } = useServerAction(createProfile, { error: "generic" });
  const [picked, setPicked] = useState(country);
  const [whatsapp, setWhatsapp] = useState("");
  const [wrong, setWrong] = useState<string[]>([]);

  const submit = onSubmitFields((field) => {
    const input = { displayName: field("displayName"), jobTitle: field("jobTitle"), country: picked, whatsapp };
    const errors = fieldErrors(freelancerWelcomeSchema, input);
    setWrong(errors);
    if (errors.length === 0) run(input);
    else document.getElementById(errors[0]!)?.focus();
  });
  const nameError = wrong.includes("displayName") && tInvalid("displayName", { min: FREELANCER_NAME_MIN, max: FREELANCER_NAME_MAX });
  const jobError = wrong.includes("jobTitle") && tInvalid("jobTitle", { min: FREELANCER_JOB_MIN, max: FREELANCER_JOB_MAX });
  const countryError = wrong.includes("country") && tInvalid("country");
  const phoneError = wrong.includes("whatsapp") && tInvalid("whatsapp");

  return (
    <form method="post" noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field label={t("name")} htmlFor="displayName" note={t("nameNote")} error={nameError}>
        <TextInput id="displayName" name="displayName" autoComplete="name" maxLength={FREELANCER_NAME_MAX} {...invalidProps("displayName", nameError)} />
      </Field>
      <Field label={t("jobTitle")} htmlFor="jobTitle" error={jobError}>
        <TextInput id="jobTitle" name="jobTitle" autoComplete="organization-title" placeholder={t("jobTitlePlaceholder")} maxLength={FREELANCER_JOB_MAX} {...invalidProps("jobTitle", jobError)} />
      </Field>
      <Field label={t("country")} htmlFor="country" error={countryError}>
        <SelectInput id="country" name="country" autoComplete="country" value={picked} onChange={(event) => setPicked(event.target.value)} {...invalidProps("country", countryError)}>
          {countries.map((option) => (
            <option key={option.code} value={option.code}>
              {option.name}
            </option>
          ))}
        </SelectInput>
      </Field>
      <Field label={t("whatsapp")} htmlFor="whatsapp" note={t("whatsappNote")} error={phoneError}>
        <PhoneField id="whatsapp" defaultCountry={picked} onValueChange={setWhatsapp} {...invalidProps("whatsapp", phoneError)} />
      </Field>
      <ActionErrorNote error={result?.error} />
      <Button type="submit" size="wide" disabled={pending} aria-busy={pending}>
        {tWelcome("submit")}
      </Button>
    </form>
  );
}
