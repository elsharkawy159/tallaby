"use client";

import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { PHONE_INPUT_ADAPTER, type PhoneCountry } from "@workspace/lib/sellers/phone";
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@workspace/ui/components/form";
import { PhoneInput } from "@workspace/ui/components/phone-input";

import { AUTH_INPUT_BOX } from "../login/auth-ui";

/**
 * A mobile number from any country. The country starts from the visitor's
 * location, follows a typed or pasted `+967…`, and can be picked by hand. The
 * form value is the normalized number, or "" while it isn't a valid one. The
 * field itself is the shared `PhoneInput`; this adds the form and the looks.
 */
export function PhoneField<T extends FieldValues>({
  form,
  name,
  label,
  description,
  defaultCountry,
  disabled,
}: {
  form: UseFormReturn<T>;
  name: Path<T>;
  label: string;
  description?: string;
  defaultCountry: PhoneCountry;
  disabled?: boolean;
}) {
  const t = useTranslations("signup");
  const locale = useLocale();

  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="gap-1.5">
          <FormLabel className="text-[13px] font-bold text-(--s-text)">{label}</FormLabel>
          <FormControl>
            <PhoneInput
              ref={field.ref}
              name={field.name}
              adapter={PHONE_INPUT_ADAPTER}
              locale={locale}
              defaultCountry={defaultCountry}
              disabled={disabled}
              countryLabel={t("phoneCountry")}
              placeholder={(country) => (country === "EG" ? t("phonePlaceholder") : undefined)}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              className={AUTH_INPUT_BOX}
              pickerClassName="border-(--s-field) px-3 text-[15px] text-(--s-text) focus-within:bg-(--s-focus-soft) [&_svg]:text-(--s-subtle)"
              inputClassName="px-3.5 text-[15px] text-(--s-text) placeholder:text-(--s-placeholder)"
            />
          </FormControl>
          {description && <FormDescription className="text-xs text-(--s-subtle)">{description}</FormDescription>}
          <FormMessage className="text-xs font-semibold" />
        </FormItem>
      )}
    />
  );
}
