"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { PHONE_INPUT_ADAPTER, toPhoneCountry } from "@workspace/lib/sellers/phone";
import { PhoneInput } from "@workspace/ui/components/phone-input";
import { cn } from "@workspace/ui/lib/utils";
import { useVisitorCountry } from "@/lib/marketing/visitor-currency.client";

/**
 * The contact phone of the media buyer form: the shared `PhoneInput` in the
 * marketing look. It starts on Egypt and moves to the visitor's IP country
 * once that is known (the page stays static, so the country comes from the
 * proxy's `Server-Timing` or `/api/geo`), unless the buyer already picked a
 * country, typed a number or has a saved one.
 */
export default function MediaBuyerPhone({
  id,
  defaultValue,
  invalid,
  onValueChange,
}: {
  id: string;
  defaultValue: string;
  invalid: boolean;
  onValueChange: (value: string) => void;
}) {
  const t = useTranslations("mediaBuyers.panel");
  const locale = useLocale();
  const country = toPhoneCountry(useVisitorCountry());

  return (
    <PhoneInput
      id={id}
      adapter={PHONE_INPUT_ADAPTER}
      locale={locale}
      defaultCountry={country}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      countryLabel={t("fields.phoneCountry")}
      placeholder={(code) => (code === "EG" ? t("fields.phonePlaceholder") : undefined)}
      aria-invalid={invalid || undefined}
      className={cn(
        "flex h-[50px] items-center overflow-hidden rounded-[14px] border-[1.5px] border-line-strong bg-surface transition-[border-color,box-shadow] duration-150 focus-within:border-ink-brand focus-within:shadow-[var(--ring-focus)]",
        invalid && "border-danger",
      )}
      pickerClassName="border-line-strong px-3 text-[15px] text-ink-900 focus-within:bg-tint [&_svg]:text-slate-ink"
      inputClassName="px-3.5 text-[15px] text-ink-900 placeholder:text-slate-ink/60"
    />
  );
}
