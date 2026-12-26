"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronsUpDown } from "lucide-react";

import { Command, CommandInput, CommandItem, CommandList } from "@workspace/ui/components/command";
import { FieldHint, FieldLabel } from "@/app/[locale]/(main)/stores/[storeId]/products/add/form-kit";
import { cn } from "@/lib/utils";
import { matchesSearch, type CategoryChoice } from "./category-tree-view.lib";

/** Rows shown at once; a longer list is searched, not scrolled. */
const MAX_SHOWN = 60;
const NONE = "none";

/**
 * Picks one category by its full path, with a search (a store may have 1,000).
 * The list opens in place, not over the window it is in, so it scrolls with it
 * on a phone. `noneLabel` is the choice with no category (value null).
 */
export function CategoryPicker({
  label,
  hint,
  noneLabel,
  choices,
  value,
  onChange,
  disabled,
  placeholder,
}: {
  label: string;
  hint?: string;
  /** Leave out when a category must be picked; `placeholder` shows until then. */
  noneLabel?: string;
  choices: CategoryChoice[];
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const t = useTranslations("categoriesBrands.picker");
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = value === null ? null : choices.find((c) => c.id === value);
  const shownLabel = selected?.label ?? noneLabel ?? placeholder;

  const trimmed = query.trim();
  const found = trimmed ? choices.filter((c) => matchesSearch(c.search, trimmed)) : choices;
  const showNone = noneLabel !== undefined && !trimmed;

  const toggle = (next: boolean) => {
    setOpen(next);
    if (!next) setQuery("");
  };
  const pick = (next: string | null) => {
    onChange(next);
    toggle(false);
    document.getElementById(id)?.focus();
  };

  const row = (rowId: string | null, text: string, muted = false) => (
    <CommandItem
      key={rowId ?? NONE}
      value={rowId ?? NONE}
      onSelect={() => pick(rowId)}
      className="min-h-(--s-h-md) rounded-[10px] px-2.5 text-start text-[13px] text-(--s-text) data-[selected=true]:bg-(--s-tint)"
    >
      <span className={cn("min-w-0 flex-1 break-words", muted && "text-(--s-muted)")}>{text}</span>
      {rowId === value && <Check aria-hidden className="size-4 shrink-0 text-(--s-primary)" />}
    </CommandItem>
  );

  return (
    <div className="min-w-0 space-y-1.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-expanded={open}
        onClick={() => toggle(!open)}
        className="flex min-h-(--s-h-lg) w-full cursor-pointer items-center gap-2 rounded-(--s-r-field) border-[1.5px] border-(--s-field) bg-(--s-surface) px-3 py-2 text-start text-sm text-(--s-text) outline-none focus-visible:border-(--s-primary) focus-visible:shadow-[0_0_0_3px_var(--s-focus-soft)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className={cn("min-w-0 flex-1 break-words", !selected && "text-(--s-muted)")}>{shownLabel}</span>
        <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-(--s-subtle)" />
      </button>
      {open && (
        <Command shouldFilter={false} label={label} className="h-auto rounded-(--s-r-field) border border-(--s-line) bg-(--s-surface)">
          {/* Focus here also moves through the list with the arrow keys. */}
          <CommandInput autoFocus value={query} onValueChange={setQuery} placeholder={t("search")} />
          <CommandList className="max-h-56 p-1">
            {showNone && row(null, noneLabel, true)}
            {found.slice(0, MAX_SHOWN).map((c) => row(c.id, c.label))}
            {found.length === 0 && !showNone && <p className="px-3 py-5 text-center text-[13px] text-(--s-muted)">{t("empty")}</p>}
            {found.length > MAX_SHOWN && (
              <p className="px-3 py-2 text-center text-xs text-(--s-faint)">{t("more", { count: found.length - MAX_SHOWN })}</p>
            )}
          </CommandList>
        </Command>
      )}
      {hint && <FieldHint>{hint}</FieldHint>}
    </div>
  );
}
