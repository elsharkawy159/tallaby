"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FileCheck } from "lucide-react";
import { Field, SectionCard, TextArea } from "@/components/seller-ui";
import { savePolicies } from "./policies.server";

export type PolicyTexts = { returnPolicy: string; shippingPolicy: string; privacyPolicy: string };

/** The account's policy texts (F-46c), saved with General's save bar. `initial` is null for a team member. */
export function usePolicies(initial: PolicyTexts | null) {
  const t = useTranslations("settings.account");
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState(initial);
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);

  return {
    values,
    dirty,
    set: (key: keyof PolicyTexts, value: string) => setValues((current) => current && { ...current, [key]: value }),
    /** Saves when changed; returns an error message or null. */
    save: async () => {
      if (!dirty || !values) return null;
      const result = await savePolicies(values);
      if (!result.success) return t(`errors.${result.error}`);
      setSaved(values);
      return null;
    },
    reset: () => setValues(saved),
  };
}

/** Store settings › General › Policies: return, shipping and privacy text for every store on this account. Nothing for a team member. */
export function PoliciesCard({ policies, disabled }: { policies: ReturnType<typeof usePolicies>; disabled: boolean }) {
  const t = useTranslations("settings.account.policies");
  const { values, set } = policies;
  if (!values) return null;

  const area = (key: keyof PolicyTexts, label: string, note?: string) => (
    <Field label={label} htmlFor={key} note={note}>
      <TextArea id={key} rows={4} maxLength={5000} disabled={disabled} value={values[key]} onChange={(event) => set(key, event.target.value)} />
    </Field>
  );

  return (
    <SectionCard id="policies" icon={FileCheck} title={t("title")} description={t("description")}>
      {area("returnPolicy", t("returns"))}
      {area("shippingPolicy", t("shipping"))}
      {area("privacyPolicy", t("privacy"), t("privacyHint"))}
    </SectionCard>
  );
}
