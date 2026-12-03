"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  PHONE_COUNTRIES,
  detectPhoneCountry,
  parseSellerPhone,
  phoneCallingCode,
  type PhoneCountry,
} from "@workspace/lib/sellers/phone";
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@workspace/ui/components/form";

import { AUTH_INPUT_BOX } from "../login/auth-ui";

const flag = (country: PhoneCountry) =>
  String.fromCodePoint(...[...country].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));

const noSubscription = () => () => {};

/**
 * A mobile number from any country. The country starts from the visitor's
 * location, follows a typed or pasted `+967…`, and can be picked by hand. The
 * form value is the normalized number, or "" while it isn't a valid one.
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
  const [country, setCountry] = useState(defaultCountry);
  const [text, setText] = useState("");
  // Country names can differ between the server and the browser, so the full list is the browser's only.
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false);
  const options = useMemo(() => {
    if (!inBrowser) return [];
    const names = new Intl.DisplayNames([locale], { type: "region" });
    return PHONE_COUNTRIES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name, locale));
  }, [inBrowser, locale]);

  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => {
        const update = (nextText: string, nextCountry: PhoneCountry) => {
          setText(nextText);
          setCountry(nextCountry);
          field.onChange(parseSellerPhone(nextText, nextCountry)?.value ?? "");
        };
        return (
          <FormItem className="gap-1.5">
            <FormLabel className="text-[13px] font-bold text-(--s-text)">{label}</FormLabel>
            <div dir="ltr" className={AUTH_INPUT_BOX}>
              <div className="relative flex h-full shrink-0 items-center gap-1.5 border-e border-(--s-field) px-3 text-[15px] text-(--s-text) focus-within:bg-(--s-focus-soft)">
                <span aria-hidden>{flag(country)}</span>
                <span aria-hidden>{phoneCallingCode(country)}</span>
                <ChevronDown aria-hidden className="size-3.5 text-(--s-subtle)" />
                <select
                  aria-label={t("phoneCountry")}
                  autoComplete="off"
                  value={country}
                  disabled={disabled}
                  onChange={(e) => {
                    const next = e.target.value as PhoneCountry;
                    // A number written with another country's code would switch the pick straight back.
                    update(detectPhoneCountry(text) ? "" : text, next);
                  }}
                  className="absolute inset-0 size-full cursor-pointer text-base opacity-0"
                >
                  {options.length === 0 && <option value={country}>{phoneCallingCode(country)}</option>}
                  {options.map((option) => (
                    <option key={option.code} value={option.code}>
                      {`${option.name} (⁦${phoneCallingCode(option.code)}⁩)`}
                    </option>
                  ))}
                </select>
              </div>
              <FormControl>
                <input
                  ref={field.ref}
                  name={field.name}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={text}
                  disabled={disabled}
                  placeholder={country === "EG" ? t("phonePlaceholder") : undefined}
                  onChange={(e) => update(e.target.value, detectPhoneCountry(e.target.value) ?? country)}
                  onBlur={() => {
                    // Shown as the country writes it, with the code beside it.
                    const phone = parseSellerPhone(text, country);
                    if (phone) update(phone.national, phone.country);
                    field.onBlur();
                  }}
                  className="h-full min-w-0 flex-1 border-0 bg-transparent px-3.5 text-left text-[15px] text-(--s-text) outline-none placeholder:text-(--s-placeholder)"
                />
              </FormControl>
            </div>
            {description && <FormDescription className="text-xs text-(--s-subtle)">{description}</FormDescription>}
            <FormMessage className="text-xs font-semibold" />
          </FormItem>
        );
      }}
    />
  );
}
