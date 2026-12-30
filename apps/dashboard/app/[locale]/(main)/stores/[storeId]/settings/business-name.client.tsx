"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Field, TextInput } from "@/components/seller-ui";
import { saveBusinessName } from "./business-name.server";

/**
 * The account's legal business name, saved with General's save bar (owner, 2026-12-30; on the Contact
 * page until then). `initial` is null for a team member: it is the owner's account, not the store's.
 */
export function useBusinessName(initial: string | null) {
  const t = useTranslations("settings");
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const dirty = value !== saved;

  return {
    value,
    error,
    dirty,
    set: (next: string) => {
      setValue(next);
      setError(null);
    },
    /** Checks a changed name; returns an error message or null. */
    validate: () => {
      if (!dirty || value?.trim()) return null;
      const message = t("fields.businessNameRequired");
      setError(message);
      return message;
    },
    /** Saves when changed; returns an error message or null. */
    save: async () => {
      if (!dirty || value === null) return null;
      const result = await saveBusinessName(value);
      if (!result.success) return t(`account.errors.${result.error}`);
      setSaved(value);
      return null;
    },
    reset: () => {
      setValue(saved);
      setError(null);
    },
  };
}

/** In General › Contact, for the owner only. */
export function BusinessNameField({ name, disabled }: { name: ReturnType<typeof useBusinessName>; disabled: boolean }) {
  const t = useTranslations("settings.fields");
  if (name.value === null) return null;
  return (
    <Field label={t("businessName")} hint={t("businessNameNote")} htmlFor="businessName" error={name.error ?? undefined}>
      <TextInput
        id="businessName"
        maxLength={200}
        placeholder={t("businessNamePlaceholder")}
        disabled={disabled}
        aria-invalid={name.error ? true : undefined}
        value={name.value}
        onChange={(event) => name.set(event.target.value)}
      />
    </Field>
  );
}
