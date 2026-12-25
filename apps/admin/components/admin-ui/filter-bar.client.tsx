"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { useDebounce } from "@workspace/ui/hooks/use-debounce";
import type { DataTableFilter } from "@/app/(dashboard)/_components/data-table/data-table.types";
import { SEARCH_PARAM } from "@/app/(dashboard)/_components/data-table/search-params";
import { useTableUrlState } from "@/app/(dashboard)/_components/data-table/use-table-url-state";
import { ChoiceFilter } from "./choice-filter.client";
import { DateRangeFilter } from "./date-range-filter.client";
import { SearchFilter } from "./search-filter.client";

export interface FilterSearchControl {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Wait before `onChange` fires (server search). 0 = at once. */
  debounceMs?: number;
}

function SearchInput({ value, onChange, placeholder, debounceMs = 0 }: FilterSearchControl) {
  const [draft, setDraft] = useState(value);
  const debounced = useDebounce(draft, debounceMs);
  const lastSent = useRef(value);

  // Follow outside changes (Clear, back button) without clobbering typing.
  useEffect(() => {
    if (value !== lastSent.current) {
      lastSent.current = value;
      setDraft(value);
    }
  }, [value]);

  useEffect(() => {
    const next = debounceMs ? debounced : draft;
    if (next === lastSent.current) return;
    lastSent.current = next;
    onChange(next);
    // onChange identity changes with every URL update; only react to input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounceMs ? debounced : draft]);

  return (
    <div className="relative w-full sm:w-80">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-8 w-full bg-card pr-8 pl-8"
      />
      {draft && (
        <button
          type="button"
          aria-label="Clear search"
          className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          onClick={() => setDraft("")}
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

/** The bar itself, for any state: `FilterBar` keeps it in the URL, a client `DataTable` in memory. */
export function FilterControls({
  search,
  filters,
  getValue,
  setValue,
  getFacets,
  isFiltered,
  onClear,
  actions,
}: {
  search?: FilterSearchControl | null;
  filters: DataTableFilter[];
  /** Current value per filter: a list, or [from, to] for a date range. */
  getValue: (filter: DataTableFilter) => string[];
  setValue: (filter: DataTableFilter, values: string[]) => void;
  getFacets?: (filter: DataTableFilter) => Map<unknown, number> | undefined;
  isFiltered: boolean;
  onClear: () => void;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        {search && <SearchInput {...search} />}
        {filters.map((filter) => {
          const values = getValue(filter);
          if (filter.type === "dateRange") {
            return (
              <DateRangeFilter
                key={filter.id}
                title={filter.title}
                from={values[0] || undefined}
                to={values[1] || undefined}
                onChange={({ from, to }) => setValue(filter, [from ?? "", to ?? ""])}
              />
            );
          }
          if (filter.type === "search") {
            return (
              <SearchFilter
                key={filter.id}
                title={filter.title}
                options={filter.options}
                selected={values}
                search={filter.search}
                placeholder={filter.placeholder}
                allLabel={filter.allLabel}
                onChange={(next) => setValue(filter, next)}
              />
            );
          }
          return (
            <ChoiceFilter
              key={filter.id}
              title={filter.title}
              options={filter.options}
              selected={values}
              single={filter.type === "select"}
              allLabel={filter.type === "select" ? filter.allLabel : undefined}
              defaultValue={filter.type === "select" ? filter.defaultValue : undefined}
              facets={getFacets?.(filter)}
              onChange={(next) => setValue(filter, next)}
            />
          );
        })}
        {isFiltered && (
          <Button variant="soft" size="sm" onClick={onClear}>
            Clear
            <X aria-hidden />
          </Button>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const dateKeys = (filter: Extract<DataTableFilter, { type: "dateRange" }>) =>
  filter.params ?? ([`${filter.id}From`, `${filter.id}To`] as const);
const paramsOf = (filter: DataTableFilter): readonly string[] =>
  filter.type === "dateRange" ? dateKeys(filter) : [filter.id];

/**
 * Search and filters of a list, kept in the URL. Each filter's `id` is its
 * param name (`${id}From` / `${id}To`, or `params`, for a date range); a change goes back to
 * page 1 and leaves every other param alone. Use `type: "select"` when the page
 * reads one value.
 */
export function FilterBar({
  search,
  filters = [],
  alsoClear = [],
  actions,
}: {
  /** `param` is the query param (default `search`). */
  search?: { placeholder: string; param?: string };
  filters?: DataTableFilter[];
  /** Params with no control of their own that narrow the list too (`seller`); Clear removes them. */
  alsoClear?: readonly string[];
  actions?: ReactNode;
}) {
  const url = useTableUrlState();
  const searchParam = search?.param ?? SEARCH_PARAM;
  const keys = [...(search ? [searchParam] : []), ...filters.flatMap(paramsOf), ...alsoClear];
  return (
    <FilterControls
      search={
        search && {
          value: url.get(searchParam),
          onChange: (value) => url.setParams({ [searchParam]: value.trim() || null }),
          placeholder: search.placeholder,
          debounceMs: 350,
        }
      }
      filters={filters}
      getValue={(filter) =>
        filter.type === "dateRange"
          ? dateKeys(filter).map((key) => url.get(key))
          : filter.type === "select"
            ? [url.get(filter.id)].filter(Boolean)
            : url.getList(filter.id)
      }
      setValue={(filter, values) =>
        filter.type === "dateRange"
          ? url.setParams(Object.fromEntries(dateKeys(filter).map((key, i) => [key, values[i]])))
          : url.setParams({ [filter.id]: values })
      }
      isFiltered={keys.some((key) => Boolean(url.get(key)))}
      onClear={() => url.setParams(Object.fromEntries(keys.map((key) => [key, null])))}
      actions={actions}
    />
  );
}
