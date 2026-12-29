"use client";

import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { useTranslations } from "next-intl";
import { STORE_ADDRESS_MAX } from "@workspace/lib/stores/address";
import { Field, FieldRow, NativeSelect, TextInput } from "@/components/seller-ui";
import type { StoreGeneralFormValues } from "./store-settings.dto";

export type CountryOption = { code: string; name: string };

/** The store's address, inside General's Contact and address card. Every part is optional. */
export function StoreAddressFields({
  register,
  errors,
  countries,
  disabled,
}: {
  register: UseFormRegister<StoreGeneralFormValues>;
  errors: FieldErrors<StoreGeneralFormValues>["address"];
  countries: CountryOption[];
  disabled: boolean;
}) {
  const t = useTranslations("storeSettings.address");
  const text = (part: keyof typeof STORE_ADDRESS_MAX, autoComplete: string, dir?: "ltr") => (
    <Field label={t(part)} htmlFor={`store-address-${part}`} error={errors?.[part]?.message}>
      <TextInput
        id={`store-address-${part}`}
        maxLength={STORE_ADDRESS_MAX[part]}
        autoComplete={autoComplete}
        dir={dir}
        className={dir && "font-montserrat rtl:text-end"}
        disabled={disabled}
        placeholder={part === "line" ? t("linePlaceholder") : undefined}
        {...register(`address.${part}`)}
      />
    </Field>
  );

  return (
    <fieldset className="flex min-w-0 flex-col gap-4 border-t border-(--s-line-soft) pt-4">
      <legend className="sr-only">{t("title")}</legend>
      <FieldRow>
        {text("line", "address-line1")}
        {text("apartment", "address-line2")}
      </FieldRow>
      <FieldRow>
        {text("city", "address-level2")}
        {text("state", "address-level1")}
      </FieldRow>
      <FieldRow>
        {text("postalCode", "postal-code", "ltr")}
        <Field label={t("country")} htmlFor="store-address-country">
          <NativeSelect id="store-address-country" autoComplete="country" disabled={disabled} {...register("address.country")}>
            <option value="">{t("countryPlaceholder")}</option>
            {countries.map((country) => (
              <option key={country.code} value={country.code}>
                {country.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </FieldRow>
      <p className="text-pretty text-xs text-(--s-faint)">{t("hint")}</p>
    </fieldset>
  );
}
