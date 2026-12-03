"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@workspace/ui/components/collapsible";
import { cn } from "@workspace/ui/lib/utils";
import type { ThemeColor } from "@workspace/store-sections/templates";

/** One option of a filter group. `disabled`: it would leave nothing to show. */
export type FilterOption = { value: string; label: string; count: number; checked: boolean; disabled: boolean };

/** A row of the list: 44px tall where it is tapped (the sheet), tighter in the sidebar. */
export const FILTER_ROW =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-[14.5px] leading-[1.5] text-ink-600 hover:bg-tint min-[1081px]:min-h-9 " +
  "has-[[data-state=checked]]:font-semibold has-[[data-state=checked]]:text-ink-900 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-45 has-[:disabled]:hover:bg-transparent";

export const FILTER_CONTROL =
  "size-[18px] border-ink-400/70 bg-surface shadow-none focus-visible:border-ink-brand focus-visible:ring-teal-500/40 data-[state=checked]:border-teal-900 data-[state=checked]:bg-teal-900 data-[state=checked]:text-white " +
  "dark:bg-surface dark:data-[state=checked]:border-ink-brand dark:data-[state=checked]:bg-ink-brand dark:data-[state=checked]:text-teal-950";

/** A group's title, how many of its options are picked while it is closed, and the options under it. */
export function FilterGroup({ title, picked, defaultOpen = true, children }: { title: string; picked: number; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-b border-line py-3 first:pt-0 last:border-b-0">
      <CollapsibleTrigger className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-start text-[15px] font-bold text-ink-900">
        {title}
        {picked && !open ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-tint-strong px-1.5 font-latin text-[11px] tabular-nums">{picked}</span> : null}
        <ChevronDown aria-hidden className={cn("ms-auto size-4 text-ink-400 transition-transform duration-150 motion-reduce:transition-none", open && "rotate-180")} />
      </CollapsibleTrigger>
      <CollapsibleContent className="py-1">{children}</CollapsibleContent>
    </Collapsible>
  );
}

export function FilterCount({ value }: { value: number }) {
  return <span className="ms-auto ps-2 font-latin text-[13px] font-normal text-ink-500 tabular-nums">{value}</span>;
}

type ListProps = { idPrefix: string; options: readonly FilterOption[]; onToggle: (value: string) => void };

/** Options picked with checkboxes. */
export function CheckList({ idPrefix, options, onToggle }: ListProps) {
  return (
    <ul>
      {options.map((option) => {
        const id = `${idPrefix}-${option.value}`;
        return (
          <li key={option.value}>
            <label htmlFor={id} className={FILTER_ROW}>
              <Checkbox id={id} checked={option.checked} disabled={option.disabled} onCheckedChange={() => onToggle(option.value)} className={FILTER_CONTROL} />
              <span className="min-w-0">{option.label}</span>
              <FilterCount value={option.count} />
            </label>
          </li>
        );
      })}
    </ul>
  );
}

/** One clear colour for each family; the themes' own shades vary around it. */
const SWATCHES: Record<ThemeColor, string> = {
  black: "#1c1c1c",
  brown: "#8a5a3c",
  red: "#c62f2f",
  orange: "#ee7f22",
  yellow: "#f2c230",
  green: "#39805a",
  teal: "#16808c",
  blue: "#2a62c4",
  purple: "#7145b0",
  pink: "#dd5f98",
};

/** Colours in two columns: the swatch is the checkbox, and its name is always next to it. */
export function ColorList({ idPrefix, options, onToggle }: ListProps) {
  return (
    <ul className="grid grid-cols-2 gap-x-1">
      {options.map((option) => {
        const id = `${idPrefix}-${option.value}`;
        return (
          <li key={option.value}>
            <label htmlFor={id} className={cn(FILTER_ROW, "relative gap-2.5", option.checked && "font-semibold text-ink-900")}>
              <input id={id} type="checkbox" checked={option.checked} disabled={option.disabled} onChange={() => onToggle(option.value)} className="peer sr-only" />
              <span
                aria-hidden
                style={{ backgroundColor: SWATCHES[option.value as ThemeColor] }}
                className="grid size-[22px] flex-none place-items-center rounded-full text-white ring-1 ring-black/10 ring-inset outline-offset-2 outline-ink-brand peer-checked:outline-2 peer-focus-visible:outline-[3px] peer-focus-visible:outline-amber-600 dark:ring-white/25"
              >
                {option.checked ? <Check className="size-3.5" strokeWidth={3} /> : null}
              </span>
              <span className="min-w-0 truncate">{option.label}</span>
              <FilterCount value={option.count} />
            </label>
          </li>
        );
      })}
    </ul>
  );
}
