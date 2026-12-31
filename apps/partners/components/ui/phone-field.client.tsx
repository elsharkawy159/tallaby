"use client";

import { useLocale, useTranslations } from "next-intl";
import { PHONE_INPUT_ADAPTER } from "@workspace/lib/sellers/phone";
import { PhoneInput } from "@workspace/ui/components/phone-input";
import { fieldBoxClass } from "./fields";

type Props = Pick<React.ComponentProps<typeof PhoneInput>, "defaultCountry" | "defaultValue" | "onValueChange" | "disabled" | "autoFocus" | "autoComplete"> & { id: string; name?: string; "aria-invalid"?: boolean; "aria-describedby"?: string };

/** A phone number from any country. It answers with the normalized number, or "" while it isn't a valid one. */
export function PhoneField(props: Props) {
  const t = useTranslations("fields");
  return (
    <PhoneInput
      adapter={PHONE_INPUT_ADAPTER}
      locale={useLocale()}
      countryLabel={t("phoneCountry")}
      placeholder={(country) => (country === "EG" ? t("phonePlaceholder") : undefined)}
      className={fieldBoxClass}
      pickerClassName="border-(--s-field) px-3 text-sm text-(--s-text) focus-within:bg-(--s-focus-soft) [&_svg]:text-(--s-subtle)"
      inputClassName="px-3.5 text-sm text-(--s-text) placeholder:text-(--s-placeholder)"
      {...props}
    />
  );
}
