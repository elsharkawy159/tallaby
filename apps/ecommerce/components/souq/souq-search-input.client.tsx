"use client";

import { useSearchParams } from "next/navigation";

export type SouqSearchInputProps = {
  placeholder: string;
  defaultValue?: string;
};

const INPUT_CLASS =
  "h-10 w-full rounded-full border bg-muted/40 ps-4 pe-12 text-sm outline-none transition focus:border-primary focus:bg-background focus:ring-2 focus:ring-primary/20";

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
