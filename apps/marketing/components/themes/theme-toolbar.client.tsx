"use client";

import * as React from "react";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@workspace/ui/components/sheet";
import { CtaButton } from "@/components/marketing/site/cta-button";
import {
  THEME_SEARCH_MAX,
  THEME_SORTS,
  activeFilterCount,
  clearOptions,
  pickNiche,
  toggleOption,
  type ThemeFacet,
  type ThemeFilters,
  type ThemeSort,
} from "@/lib/themes/theme-filters.lib";
import { useFacetLabels } from "./theme-filter-panel.client";

type Change = { filters: ThemeFilters; onChange: (filters: ThemeFilters) => void };

const CONTROL_BORDER = "border border-line-strong bg-surface hover:border-teal-300 dark:hover:border-ink-400";

export function ThemeSearch({ filters, onChange }: Change) {
  const t = useTranslations("themes.list");
  const input = React.useRef<HTMLInputElement>(null);
  return (
    <div role="search" className="relative w-full">
      <Search aria-hidden className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-400" />
      <input
        ref={input}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        value={filters.q}
        maxLength={THEME_SEARCH_MAX}
        aria-label={t("searchLabel")}
        placeholder={t("searchPlaceholder")}
        onChange={(event) => onChange({ ...filters, q: event.target.value })}
        onKeyDown={(event) => {
          // The list is already filtered: Enter only puts the phone keyboard away.
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className={`h-12 w-full rounded-full ps-12 text-base text-ink-900 placeholder:text-ink-500 focus-visible:rounded-full ${filters.q ? "pe-12" : "pe-4"} ${CONTROL_BORDER}`}
      />
      {filters.q ? (
        <button
          type="button"
          aria-label={t("searchClear")}
          onClick={() => {
            onChange({ ...filters, q: "" });
            input.current?.focus();
          }}
          className="absolute end-1.5 top-1.5 grid size-9 place-items-center rounded-full text-ink-500 hover:bg-tint hover:text-ink-900"
        >
          <X aria-hidden className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

export function ThemeSortSelect({ filters, onChange }: Change) {
  const t = useTranslations("themes.list");
  return (
    <label className="flex flex-none items-center gap-2 text-sm text-ink-500">
      <span className="max-[640px]:sr-only">{t("sort")}</span>
      <span className="relative">
        <select
          value={filters.sort}
          onChange={(event) => onChange({ ...filters, sort: event.target.value as ThemeSort })}
          className={`h-10 cursor-pointer appearance-none rounded-full ps-3.5 pe-8 text-sm font-semibold text-ink-900 focus-visible:rounded-full ${CONTROL_BORDER}`}
        >
          {THEME_SORTS.map((sort) => (
            <option key={sort} value={sort} className="bg-surface">
              {t(`sorts.${sort}`)}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-500" />
      </span>
    </label>
  );
}

/** Below 1081px the filters open in a sheet from the start side; its button says how many themes wait behind it. */
export function ThemeFilterSheet({ filters, onChange, dir, count, children }: Change & { dir: "ltr" | "rtl"; count: number; children: React.ReactNode }) {
  const t = useTranslations("themes.filters");
  const active = activeFilterCount(filters);
  return (
    <Sheet>
      <SheetTrigger className={`flex h-10 flex-none items-center gap-2 rounded-full px-3.5 text-sm font-semibold text-ink-900 min-[1081px]:hidden ${CONTROL_BORDER}`}>
        {/* The narrowest phones need the room for the count. */}
        <SlidersHorizontal className={active ? "size-4 max-[399px]:hidden" : "size-4"} aria-hidden />
        {t("title")}
        {active ? (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-teal-900 px-1.5 font-latin text-[11px] font-bold text-white tabular-nums dark:bg-ink-brand dark:text-teal-950">{active}</span>
        ) : null}
      </SheetTrigger>
      <SheetContent
        side={dir === "rtl" ? "right" : "left"}
        dir={dir}
        hideClose
        className="z-[80] w-[90vw] max-w-[380px] gap-0 border-line bg-surface p-0 data-[state=closed]:duration-200 data-[state=open]:duration-300 sm:max-w-[380px]"
      >
        <SheetHeader className="flex-row items-center justify-between gap-3 border-b border-line px-5 py-3">
          <SheetTitle className="text-[17px] font-bold text-ink-900">{t("title")}</SheetTitle>
          <SheetDescription className="sr-only">{t("apply", { count })}</SheetDescription>
          <SheetClose className="-me-2 grid size-11 place-items-center rounded-full text-ink-600 hover:bg-tint" aria-label={t("close")}>
            <X className="size-5" aria-hidden />
          </SheetClose>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">{children}</div>
        <SheetFooter className="flex-row gap-2 border-t border-line px-5 py-3.5">
          {active ? (
            <CtaButton type="button" tone="outline" onClick={() => onChange(clearOptions(filters))} className="flex-none px-5">
              {t("clearAll")}
            </CtaButton>
          ) : null}
          <SheetClose asChild>
            <CtaButton type="button" className="min-w-0 flex-1 px-4">
              {t("apply", { count })}
            </CtaButton>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/** What is picked, each with an X. A picked trade stands for its industry too. */
export function ThemeActiveChips({ filters, onChange, nicheName }: Change & { nicheName: string | null }) {
  const t = useTranslations("themes.filters");
  const labels = useFacetLabels();
  if (!activeFilterCount(filters)) return null;

  const facets: ThemeFacet[] = [...(nicheName ? [] : (["industries"] as const)), "styles", "colors", "features"];
  const chips = [
    ...(nicheName ? [{ key: "niche", label: nicheName, next: pickNiche(filters, null) }] : []),
    ...facets.flatMap((facet) => filters[facet].map((value) => ({ key: `${facet}-${value}`, label: labels[facet](value), next: toggleOption(filters, facet, value) }))),
  ];
  return (
    <div role="group" aria-label={t("active")} className="mb-6 flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={() => onChange(chip.next)}
          aria-label={t("remove", { name: chip.label })}
          className="flex h-9 items-center gap-1.5 rounded-full bg-tint ps-3.5 pe-2.5 text-[13.5px] font-semibold text-ink-900 hover:bg-tint-strong"
        >
          {chip.label}
          <X className="size-3.5 text-ink-500" aria-hidden />
        </button>
      ))}
      <button type="button" onClick={() => onChange(clearOptions(filters))} className="h-9 rounded-full px-2 text-[13.5px] font-semibold text-ink-brand underline-offset-4 hover:underline">
        {t("clearAll")}
      </button>
    </div>
  );
}
