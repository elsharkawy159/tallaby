"use client";

import { Fragment } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { cn } from "@/lib/utils";
import { fieldClass } from "./fields";

export type SectionSelectOption = {
  value: string;
  label: string;
  icon?: LucideIcon;
  /** Shown in the destructive colour (Delete account). */
  danger?: boolean;
};

export type SectionSelectGroup = {
  /** A small heading over the group's options; none for a flat list. */
  label?: string;
  options: SectionSelectOption[];
};

/**
 * A page's sub-pages as one dropdown, for phones where a pill row of tabs is
 * hard to scan (owner, 2026-12-13): Store settings and Website › Design. It
 * shows the current page; picking another calls `onValueChange` (navigate or
 * switch the tab). Hide the page's tab row at the same width.
 */
export function SectionSelect({
  groups,
  value,
  onValueChange,
  label,
  placeholder,
  className,
}: {
  groups: SectionSelectGroup[];
  /** The current option, or undefined when none is (e.g. a `#section` item). */
  value: string | undefined;
  onValueChange: (value: string) => void;
  /** The control's accessible name. */
  label: string;
  /** Shown when no option is current. */
  placeholder?: string;
  className?: string;
}) {
  return (
    // `value ?? ""` keeps Radix controlled when nothing is current (the placeholder shows).
    <Select value={value ?? ""} onValueChange={onValueChange}>
      <SelectTrigger
        aria-label={label}
        className={cn(
          fieldClass,
          "!h-12 w-full gap-2.5 font-semibold text-(--s-ink) [&_svg]:text-(--s-subtle) *:data-[slot=select-value]:gap-2.5",
          className,
        )}
      >
        <SelectValue placeholder={placeholder ?? label} />
      </SelectTrigger>
      <SelectContent className="max-h-[min(70vh,var(--radix-select-content-available-height))] rounded-(--s-r-field)">
        {groups.map((group, index) => (
          <Fragment key={group.label ?? index}>
            {index > 0 && <SelectSeparator />}
            <SelectGroup>
              {group.label && <SelectLabel className="text-[11.5px] font-bold text-(--s-faint)">{group.label}</SelectLabel>}
              {group.options.map(({ value: optionValue, label: optionLabel, icon: Icon, danger }) => (
                <SelectItem
                  key={optionValue}
                  value={optionValue}
                  className={cn(
                    "min-h-(--s-h-md) gap-2.5 text-(length:--s-fs-md)",
                    danger && "text-destructive focus:text-destructive [&_svg]:!text-destructive",
                  )}
                >
                  {Icon && <Icon aria-hidden className="size-[18px] text-(--s-subtle)" />}
                  {optionLabel}
                </SelectItem>
              ))}
            </SelectGroup>
          </Fragment>
        ))}
      </SelectContent>
    </Select>
  );
}
