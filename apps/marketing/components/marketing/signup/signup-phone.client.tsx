"use client";

import type { ComponentProps } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PHONE_INPUT_ADAPTER } from "@workspace/lib/sellers/phone";
import { PhoneInput } from "@workspace/ui/components/phone-input";

type Props = Pick<ComponentProps<typeof PhoneInput>, "ref" | "id" | "defaultValue" | "onValueChange" | "className" | "inputClassName" | "aria-invalid" | "aria-describedby">;

/**
 * A new seller's mobile, from any country: the same field as the dashboard's
 * signup. Its own file, so every country's number rules load with the sign-up
 * dialog and not with each page.
 */
export default function SignupPhone(props: Props) {
  const t = useTranslations("signup");
  return (
    <PhoneInput
      {...props}
      adapter={PHONE_INPUT_ADAPTER}
      locale={useLocale()}
      defaultCountry="EG"
      countryLabel={t("phoneCountry")}
      placeholder={(country) => (country === "EG" ? "01xxxxxxxxx" : undefined)}
      pickerClassName="border-neutral-200 px-3 font-latin text-[15px] text-ink-900 focus-within:bg-tint dark:border-line [&_svg]:text-neutral-500"
    />
  );
}
