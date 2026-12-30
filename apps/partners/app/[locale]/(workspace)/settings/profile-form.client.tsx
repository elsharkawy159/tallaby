"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { joinSchema } from "@workspace/lib/partners";
import { saveSettings } from "@/actions/settings";
import { ActionErrorNote } from "@/components/action-error.client";
import { useSwitchLocale } from "@/components/shell/switches.client";
import { Button, Field, FieldRow, invalidProps, SelectInput, TextInput } from "@/components/ui";
import { PhoneField } from "@/components/ui/phone-field.client";
import type { AppLocale } from "@/i18n/routing";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

const profileSchema = joinSchema.pick({ name: true, phone: true });
const nameOnly = profileSchema.pick({ name: true });

export function ProfileForm({ name, phone: savedPhone, locale, country }: { name: string; phone: string | null; locale: AppLocale; country: string }) {
  const t = useTranslations("settings.profile");
  const tJoin = useTranslations("join");
  const tCommon = useTranslations("common");
  const { id, isWrong, accepts, onInput } = useFields();
  const [phone, setPhone] = useState(savedPhone ?? "");
  const { switchTo } = useSwitchLocale();
  const { pending, result, run } = useServerAction(saveSettings, { error: "generic" }, ({ error }, saved) => {
    if (error) return;
    toast.success(tCommon("saved"));
    // Only when they chose another language: saving a name must not turn the page.
    if (saved.locale !== locale) switchTo(saved.locale as AppLocale);
  });

  const submit = onSubmitFields((field, form) => {
    const input = { name: field("name"), locale: field("locale") };
    // Someone who joined before we asked for a phone may leave it empty.
    const noPhone = savedPhone === null && !field("phone").trim();
    if (noPhone ? accepts(nameOnly, input, form) : accepts(profileSchema, { ...input, phone }, form)) run(noPhone ? input : { ...input, phone });
  });
  const nameError = isWrong("name") && tJoin("invalid.name");
  const phoneError = isWrong("phone") && tJoin("invalid.phone");

  return (
    <form method="post" noValidate onSubmit={submit} onInput={onInput} className="flex flex-col gap-4">
      <FieldRow>
        <Field label={tJoin("name")} htmlFor={id("name")} error={nameError}>
          <TextInput id={id("name")} name="name" autoComplete="name" maxLength={100} defaultValue={name} {...invalidProps(id("name"), nameError)} />
        </Field>
        <Field label={tJoin("phone")} htmlFor={id("phone")} error={phoneError}>
          <PhoneField id={id("phone")} name="phone" defaultCountry={country} defaultValue={savedPhone ?? undefined} onValueChange={setPhone} {...invalidProps(id("phone"), phoneError)} />
        </Field>
      </FieldRow>
      <Field label={t("language")} htmlFor={id("locale")} note={t("languageNote")}>
        <SelectInput id={id("locale")} name="locale" defaultValue={locale}>
          <option value="ar" lang="ar">
            العربية
          </option>
          <option value="en" lang="en">
            English
          </option>
        </SelectInput>
      </Field>
      <ActionErrorNote error={result?.error} />
      <Button type="submit" variant="solid" disabled={pending} aria-busy={pending} className="self-start">
        {tCommon("save")}
      </Button>
    </form>
  );
}
