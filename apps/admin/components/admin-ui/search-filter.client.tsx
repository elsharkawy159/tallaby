"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { Button } from "@workspace/ui/components/button";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@workspace/ui/components/command";
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover";
import type { DataTableFilter, DataTableFilterOption } from "@/app/(dashboard)/_components/data-table/data-table.types";
import { filterButton } from "./choice-filter.client";

type SearchFilterConfig = Extract<DataTableFilter, { type: "search" }>;

const MIN_LETTERS = 2;
const DEBOUNCE_MS = 300;

/** One choice out of a long list: what the admin types is searched on the server. */
export function SearchFilter({
  title,
  options,
  selected,
  search,
  placeholder,
  allLabel,
  onChange,
}: Omit<SearchFilterConfig, "id" | "type"> & {
  selected: string[];
  onChange: (values: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  /** The last answer, with the text it answers. */
  const [found, setFound] = useState<{ term: string; options: DataTableFilterOption[]; error?: string } | null>(null);
  const latest = useRef("");
  const wanted = term.trim();
  const longEnough = wanted.length >= MIN_LETTERS;

  useEffect(() => {
    latest.current = wanted;
    if (!longEnough) return;
    const timer = setTimeout(async () => {
      const result = await search(wanted).catch(() => ({ success: false as const, error: "The search failed. Try again." }));
      // A newer search is on its way.
      if (latest.current !== wanted) return;
      setFound(result.success ? { term: wanted, options: result.data } : { term: wanted, options: [], error: result.error });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [wanted, longEnough, search]);

  const answered = longEnough && found?.term === wanted;
  // While the next answer loads, the last one stays.
  const shown = longEnough ? (found?.options ?? []) : options.filter((option) => selected.includes(option.value));
  const labelOf = (value: string) => options.find((option) => option.value === value)?.label ?? value;
  const summary = selected.length > 2 ? `${selected.length} selected` : selected.map(labelOf).join(", ");
  const message = !longEnough
    ? `Type at least ${MIN_LETTERS} letters.`
    : answered
      ? (found.error ?? (shown.length === 0 ? "Nothing matches." : null))
      : shown.length === 0
        ? "Searching…"
        : null;

  const close = () => {
    setOpen(false);
    setTerm("");
  };
  const pick = (values: string[]) => {
    onChange(values);
    close();
  };

  return (
    <Popover open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <PopoverTrigger asChild>
        <Button variant="neutral" size="sm" className={filterButton(selected.length > 0)}>
          <span className="shrink-0">{title}{summary && ":"}</span>
          {summary && <bdi className="max-w-40 truncate font-semibold">{summary}</bdi>}
          <ChevronDown className="opacity-60" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] max-w-[calc(100vw-2rem)] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={term} onValueChange={setTerm} placeholder={placeholder ?? `Search ${title.toLowerCase()}`} />
          <CommandList aria-busy={longEnough && !answered}>
            {shown.length > 0 && (
              <CommandGroup>
                {shown.map((option) => {
                  const on = selected.includes(option.value);
                  return (
                    <CommandItem
                      key={option.value}
                      value={option.value}
                      onSelect={() => pick(on ? [] : [option.value])}
                      className={cn(
                        "data-[selected=true]:bg-muted data-[selected=true]:text-foreground",
                        on && "bg-primary-soft text-primary-ink data-[selected=true]:bg-primary-soft data-[selected=true]:text-primary-ink",
                      )}
                    >
                      <Check className={cn("size-4 shrink-0 text-primary-ink", !on && "invisible")} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span dir="auto" className="block truncate text-left">{option.label}</span>
                        {option.hint && <span dir="auto" className="block truncate text-left text-xs text-muted-foreground">{option.hint}</span>}
                      </span>
                      {on && <span className="sr-only">selected</span>}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}
            {message && (
              <p role="status" className="px-3 py-4 text-center text-sm text-muted-foreground">
                {message}
              </p>
            )}
          </CommandList>
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => pick([])}
              className="w-full border-t px-3 py-2 text-center text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:bg-muted"
            >
              {allLabel ?? `Any ${title.toLowerCase()}`}
            </button>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
