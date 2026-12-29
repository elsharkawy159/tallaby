"use client";

import { useTranslations } from "next-intl";
import { FREELANCER_CURRENCIES, type FreelancerCurrency } from "@workspace/lib/freelancers";
import { Field, invalidProps, SelectInput, TextInput } from "@/components/ui";
import type { useFields } from "@/lib/use-fields.client";

/** An amount and its currency, as a request and a quote ask for them. */
export function AmountFields({ name, label, hint, fields: { id, isWrong }, currency = "EGP" }: { name: "price" | "budget"; label: string; hint?: string; fields: Pick<ReturnType<typeof useFields>, "id" | "isWrong">; currency?: FreelancerCurrency }) {
  const t = useTranslations("fields");
  const tInvalid = useTranslations("invalid");
  const tCurrencies = useTranslations("currencies");
  const error = isWrong(name) && tInvalid("price");
  return (
    <>
      <Field label={label} hint={hint} htmlFor={id(name)} error={error}>
        <TextInput id={id(name)} name={name} inputMode="decimal" autoComplete="off" dir="ltr" maxLength={20} className="rtl:text-right" {...invalidProps(id(name), error)} />
      </Field>
      <Field label={t("currency")} htmlFor={id("currency")}>
        <SelectInput id={id("currency")} name="currency" defaultValue={currency}>
          {FREELANCER_CURRENCIES.map((key) => (
            <option key={key} value={key}>
              {tCurrencies(key)}
            </option>
          ))}
        </SelectInput>
      </Field>
    </>
  );
}
