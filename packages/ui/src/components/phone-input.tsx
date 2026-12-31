"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@workspace/ui/lib/utils";

/**
 * What the phone input needs to know about countries and numbers. It is passed
 * in (the real one is `PHONE_INPUT_ADAPTER` in `@workspace/lib/sellers/phone`)
 * because `@workspace/lib` already depends on this package.
 */
export type PhoneInputAdapter = {
  /** ISO-2 codes offered in the picker. */
  countries: readonly string[];
  /** `+20` for `EG`. */
  callingCode(country: string): string;
  /** The country named by a typed or pasted `+967…` / `00967…`, else null. */
  detectCountry(text: string): string | null;
  /** The stored form, the country and the national display of a valid number, else null. */
  parse(text: string, country: string): { value: string; country: string; national: string } | null;
};

/** The flag emoji of an ISO-2 country code. */
export const countryFlag = (country: string) => String.fromCodePoint(...[...country].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));

const noSubscription = () => () => {};

export type PhoneInputProps = Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "onBlur" | "type" | "className" | "placeholder"> & {
  adapter: PhoneInputAdapter;
  locale: string;
  /**
   * The country the picker starts on. If it changes before the person picks a
   * country, types or loads a number (a country found from their IP), the
   * picker follows it.
   */
  defaultCountry: string;
  /** A saved number (stored form) to show first. */
  defaultValue?: string;
  /** Called on every change with the normalized number, or "" while the text is not a valid number. */
  onValueChange?: (value: string) => void;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  /** Accessible name of the country picker. */
  countryLabel: string;
  /** A hint for the empty input; a function can answer per country. */
  placeholder?: string | ((country: string) => string | undefined);
  /** The box around the picker and the input (border, height, focus ring). */
  className?: string;
  /** The country part (flag, code, arrow). */
  pickerClassName?: string;
  inputClassName?: string;
};

/**
 * A mobile number from any country: flag, calling code and a country picker
 * beside a number input. A typed or pasted `+967…` switches the country, the
 * number is shown the way its country writes it after blur, and the value sent
 * out is the normalized number. Free of any form library and of app styling:
 * pass looks through the class props. The box is always left to right, so the
 * number reads correctly in right-to-left pages.
 */
export function PhoneInput({
  adapter,
  locale,
  defaultCountry,
  defaultValue,
  onValueChange,
  onBlur,
  countryLabel,
  placeholder,
  className,
  pickerClassName,
  inputClassName,
  disabled,
  autoComplete = "tel",
  ...inputProps
}: PhoneInputProps) {
  const [initial] = React.useState(() => (defaultValue ? adapter.parse(defaultValue, defaultCountry) : null));
  const [country, setCountry] = React.useState(initial?.country ?? defaultCountry);
  const [text, setText] = React.useState(initial?.national ?? "");
  const touched = React.useRef(Boolean(initial));
  // Country names can differ between the server and the browser, so the full list is the browser's only.
  const inBrowser = React.useSyncExternalStore(noSubscription, () => true, () => false);
  const options = React.useMemo(() => {
    if (!inBrowser) return [];
    const names = new Intl.DisplayNames([locale], { type: "region" });
    return adapter.countries.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name, locale));
  }, [adapter, inBrowser, locale]);

  React.useEffect(() => {
    if (!touched.current) setCountry(defaultCountry);
  }, [defaultCountry]);

  const update = (nextText: string, nextCountry: string) => {
    touched.current = true;
    setText(nextText);
    setCountry(nextCountry);
    onValueChange?.(adapter.parse(nextText, nextCountry)?.value ?? "");
  };

  const hint = typeof placeholder === "function" ? placeholder(country) : placeholder;

  return (
    <div dir="ltr" className={className}>
      <div className={cn("relative flex h-full shrink-0 items-center gap-1.5 border-e", pickerClassName)}>
        <span aria-hidden>{countryFlag(country)}</span>
        <span aria-hidden>{adapter.callingCode(country)}</span>
        <ChevronDown aria-hidden className="size-3.5" />
        <select
          aria-label={countryLabel}
          autoComplete="off"
          value={country}
          disabled={disabled}
          onChange={(event) => {
            // A number written with another country's code would switch the pick straight back.
            update(adapter.detectCountry(text) ? "" : text, event.target.value);
          }}
          className="absolute inset-0 size-full cursor-pointer text-base opacity-0"
        >
          {options.length === 0 && <option value={country}>{adapter.callingCode(country)}</option>}
          {options.map((option) => (
            <option key={option.code} value={option.code}>
              {`${option.name} (⁦${adapter.callingCode(option.code)}⁩)`}
            </option>
          ))}
        </select>
      </div>
      <input
        {...inputProps}
        type="tel"
        inputMode="tel"
        autoComplete={autoComplete}
        value={text}
        disabled={disabled}
        placeholder={hint}
        onChange={(event) => update(event.target.value, adapter.detectCountry(event.target.value) ?? country)}
        onBlur={(event) => {
          // Shown as the country writes it, with the code beside it.
          const phone = adapter.parse(text, country);
          if (phone) update(phone.national, phone.country);
          onBlur?.(event);
        }}
        className={cn("h-full min-w-0 flex-1 border-0 bg-transparent text-left outline-none", inputClassName)}
      />
    </div>
  );
}
