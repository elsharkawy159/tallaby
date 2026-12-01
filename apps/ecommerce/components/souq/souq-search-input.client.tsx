"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";

export type SouqSearchInputProps = {
  placeholder: string;
  defaultValue?: string;
};

const INPUT_CLASS =
  "h-11 w-full min-w-0 bg-transparent px-3 text-sm text-(--souq-ink) outline-none placeholder:text-[#7c8a91] md:px-4";

/** The search field; also the Suspense fallback (empty) before the query is known. */
export function SouqSearchInputField({ placeholder, defaultValue }: SouqSearchInputProps) {
  return (
    <input
      // A new key when the words change, so the uncontrolled field shows them after a navigation.
      key={defaultValue ?? ""}
      id="souq-search"
      name="q"
      type="search"
      maxLength={64}
      autoComplete="off"
      enterKeyHint="search"
      placeholder={placeholder}
      defaultValue={defaultValue}
      className={INPUT_CLASS}
    />
  );
}

/** Shows the page's current `q` (the layout can't read searchParams). */
export function SouqSearchInput({ placeholder }: { placeholder: string }) {
  const q = useSearchParams().get("q")?.slice(0, 64) ?? "";
  return <SouqSearchInputField placeholder={placeholder} defaultValue={q} />;
}

export type SouqScopeOption = { value: string; label: string };

type ScopeProps = { label: string; allLabel: string; options: SouqScopeOption[] };

const SCOPE_CLASS =
  "h-11 w-full cursor-pointer appearance-none truncate bg-transparent ps-3 pe-7 text-[13px] text-[#33434b] outline-none";

/**
 * The search's department scope (`dept`, design proposal §3). The field has a
 * name only when a department is picked, so "all" adds nothing to the URL.
 * Also the Suspense fallback ("all") before the page's query is known.
 */
export function SouqSearchScopeField({
  label,
  allLabel,
  options,
  defaultValue = "",
}: ScopeProps & { defaultValue?: string }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <select
      aria-label={label}
      name={value ? "dept" : undefined}
      value={value}
      onChange={(event) => setValue(event.target.value)}
      className={SCOPE_CLASS}
    >
      <option value="">{allLabel}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** Shows the page's current `dept` when it is one of the departments. */
export function SouqSearchScope(props: ScopeProps) {
  const dept = useSearchParams().get("dept") ?? "";
  const current = props.options.some((o) => o.value === dept) ? dept : "";
  return <SouqSearchScopeField key={current} {...props} defaultValue={current} />;
}
