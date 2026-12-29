"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Input } from "@workspace/ui/components/input";
import { ALL_CALLING_CODES, joinPhone, splitPhone } from "@workspace/lib/address/calling-codes";

/**
 * The phone with a country code list, for a store that takes numbers from any
 * country (F-194). Loaded only there. It reads and writes one string, the way
 * the plain phone box does.
 */
export default function PhoneCodeInput({
  id,
  home,
  value,
  invalid,
  onChange,
  onBlur,
}: {
  id: string;
  /** The store's own country, chosen at first. */
  home: string;
  value: string;
  invalid: boolean;
  onChange: (phone: string) => void;
  onBlur: () => void;
}) {
  const t = useTranslations("checkout.simpleForm");
  const locale = useLocale();
  const [parts, setParts] = useState(() => splitPhone(value, home));
  // Another saved address was picked: show its number.
  const shown = joinPhone(parts.country, parts.local, home) === value ? parts : splitPhone(value, home);

  const countries = useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: "region" });
    const list = Object.entries(ALL_CALLING_CODES).map(([iso, code]) => ({ iso, code, name: names.of(iso) ?? iso }));
    return list.sort((a, b) => a.name.localeCompare(b.name, locale));
  }, [locale]);

  const update = (next: { country: string; local: string }) => {
    setParts(next);
    onChange(joinPhone(next.country, next.local, home));
  };

  return (
    <div dir="ltr" className="flex gap-2">
      <div className="relative shrink-0">
        {/* The closed list shows only the code; the open one names the countries. */}
        <span aria-hidden className="pointer-events-none flex h-11 w-20 items-center justify-between rounded-md border border-input px-3 text-sm">
          +{ALL_CALLING_CODES[shown.country]}
          <span className="text-[10px] text-gray-500">▼</span>
        </span>
        <select
          aria-label={t("phoneCode")}
          autoComplete="tel-country-code"
          value={shown.country}
          onChange={(e) => update({ ...shown, country: e.target.value })}
          className="absolute inset-0 w-full cursor-pointer opacity-0"
        >
          {countries.map(({ iso, code, name }) => (
            <option key={iso} value={iso}>
              {name} (+{code})
            </option>
          ))}
        </select>
      </div>
      <Input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        maxLength={20}
        className="min-w-0 flex-1"
        value={shown.local}
        aria-invalid={invalid || undefined}
        onChange={(e) => update({ ...shown, local: e.target.value })}
        onBlur={onBlur}
      />
    </div>
  );
}
