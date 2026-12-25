"use client";

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { Button } from "@workspace/ui/components/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@workspace/ui/components/command";
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover";
import type { DataTableFilterOption } from "@/app/(dashboard)/_components/data-table/data-table.types";

/** The look of a filter button; soft teal while it is on. */
export const filterButton = (on: boolean) =>
  cn("h-8 max-w-full font-medium", on && "border-transparent bg-primary-soft text-primary-ink hover:bg-primary-soft");

/**
 * One filter as a menu of choices, with a search box when the list is long.
 * `single` picks one value and closes; otherwise several can be on together.
 */
export function ChoiceFilter({
  title,
  options,
  selected,
  onChange,
  single = false,
  allLabel,
  defaultValue,
  facets,
}: {
  title: string;
  options: DataTableFilterOption[];
  selected: string[];
  onChange: (values: string[]) => void;
  single?: boolean;
  /** Text of the entry that turns the filter off. */
  allLabel?: string;
  /** `single` only: the choice in force while nothing is picked, so there is no "off" entry. */
  defaultValue?: string;
  /** Row counts per option value (client tables only). */
  facets?: Map<unknown, number>;
}) {
  const [open, setOpen] = useState(false);
  const shown = selected.length === 0 && defaultValue ? [defaultValue] : selected;
  const chosen = new Set(shown);
  const labelOf = (value: string) => options.find((option) => option.value === value)?.label ?? value;
  const summary = shown.length > 2 ? `${shown.length} selected` : shown.map(labelOf).join(", ");

  const pick = (value: string) => {
    if (single) {
      onChange(chosen.has(value) || value === defaultValue ? [] : [value]);
      setOpen(false);
      return;
    }
    const next = new Set(chosen);
    if (!next.delete(value)) next.add(value);
    onChange([...next]);
  };
  const clear = () => {
    onChange([]);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="neutral" size="sm" className={filterButton(selected.length > 0)}>
          <span className="shrink-0">{title}{summary && ":"}</span>
          {summary && <bdi className="max-w-40 truncate font-semibold">{summary}</bdi>}
          <ChevronDown className="opacity-60" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[260px] p-0" align="start">
        <Command>
          {options.length > 7 && <CommandInput placeholder={`Search ${title.toLowerCase()}`} />}
          <CommandList>
            <CommandEmpty>Nothing matches.</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const on = chosen.has(option.value);
                const count = facets?.get(option.value);
                return (
                  <CommandItem
                    key={option.value}
                    value={`${option.label} ${option.value}`}
                    onSelect={() => pick(option.value)}
                    className={cn(
                      // The shared menu highlights in solid orange; here that colour is kept for actions.
                      "data-[selected=true]:bg-muted data-[selected=true]:text-foreground",
                      on && "bg-primary-soft text-primary-ink data-[selected=true]:bg-primary-soft data-[selected=true]:text-primary-ink",
                    )}
                  >
                    <Check className={cn("size-4 shrink-0 text-primary-ink", !on && "invisible")} aria-hidden />
                    {option.icon && <option.icon className="size-4 text-muted-foreground" />}
                    <span className="truncate">{option.label}</span>
                    {on && <span className="sr-only">selected</span>}
                    {count ? <span className="ml-auto pl-2 text-xs text-muted-foreground tabular-nums">{count}</span> : null}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
          {selected.length > 0 && !defaultValue && (
            <>
              <CommandSeparator />
              <button
                type="button"
                onClick={clear}
                className="w-full px-3 py-2 text-center text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:bg-muted"
              >
                {allLabel ?? `Any ${title.toLowerCase()}`}
              </button>
            </>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
