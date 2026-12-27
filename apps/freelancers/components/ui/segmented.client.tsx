"use client";

import { cn } from "@workspace/ui/lib/utils";

type Option<T extends string> = { value: T; label: React.ReactNode; lang?: string };

/** A choice between a few options, all visible. `value` is null while it isn't known yet. */
export function Segmented<T extends string>({ label, options, value, disabled, onChange }: { label: string; options: readonly Option<T>[]; value: T | null; disabled?: boolean; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full gap-1 rounded-full bg-(--s-fill) p-1">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            lang={option.lang}
            aria-pressed={active}
            disabled={disabled}
            onClick={() => !active && onChange(option.value)}
            className={cn(
              "inline-flex h-(--s-h-sm) cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-(--s-muted) transition-colors duration-150 hover:text-(--s-ink) disabled:opacity-60 max-[600px]:h-10 [&_svg]:size-4",
              active && "bg-(--s-surface) text-(--s-ink) shadow-(--s-shadow-card) dark:bg-(--s-field)",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
