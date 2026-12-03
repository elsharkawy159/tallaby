"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { RadioGroup, RadioGroupItem } from "@workspace/ui/components/radio-group";
import { cn } from "@workspace/ui/lib/utils";
import { searchIn, type ThemeNicheOption } from "@/lib/themes/theme-filters.lib";
import { FILTER_CONTROL, FILTER_ROW, FilterCount } from "./filter-options.client";

/** Trades listed before "Show all"; a longer list also gets its own search. */
const SHOWN = 8;

/** The radio value of "All trades" (Radix wants one that isn't empty). */
const ANY = "__any";

/** One trade at a time. There are 80+ of them, so the list opens short and can be searched. */
export function NicheFilter({
  idPrefix,
  dir,
  options,
  selected,
  anyCount,
  onPick,
}: {
  idPrefix: string;
  dir: "ltr" | "rtl";
  options: readonly ThemeNicheOption[];
  selected: string | null;
  /** The themes listed with no trade picked. */
  anyCount: number;
  onPick: (option: ThemeNicheOption | null) => void;
}) {
  const t = useTranslations("themes.filters");
  const [query, setQuery] = React.useState("");
  const [all, setAll] = React.useState(false);

  const long = options.length > SHOWN;
  const searching = long && query.trim() !== "";
  const found = searching ? options.filter(searchIn(options, query)) : options;
  // The picked trade is always in the list, even past the fold.
  const shown = searching || all || !long ? found : found.filter((option, index) => index < SHOWN || option.id === selected);

  return (
    <div>
      {long ? (
        <label className="relative mx-2 mb-1.5 block">
          <span className="sr-only">{t("nicheSearch")}</span>
          <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
          <input
            type="text"
            inputMode="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("nicheSearch")}
            autoComplete="off"
            // 16px on phones, or iOS zooms the page in.
            className="h-11 w-full rounded-lg border border-line-strong bg-surface ps-9 pe-3 text-base text-ink-900 placeholder:text-ink-500 min-[1081px]:h-9 min-[1081px]:text-sm"
          />
        </label>
      ) : null}
      <RadioGroup
        dir={dir}
        value={selected ?? ANY}
        onValueChange={(value) => onPick(options.find((option) => option.id === value) ?? null)}
        aria-label={t("niches")}
        className="gap-0"
      >
        {searching ? null : <NicheRow id={`${idPrefix}-any`} value={ANY} name={t("anyNiche")} count={anyCount} />}
        {shown.map((option) => (
          <NicheRow key={option.id} id={`${idPrefix}-${option.id}`} value={option.id} name={option.name} count={option.count} disabled={!option.count && option.id !== selected} />
        ))}
      </RadioGroup>
      {searching && !shown.length ? <p className="px-2 py-2 text-sm text-ink-500">{t("nicheNone")}</p> : null}
      {long && !searching ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="mt-1 min-h-10 rounded-lg px-2 text-sm font-semibold text-ink-brand underline-offset-4 hover:underline"
        >
          {all ? t("showFewer") : t("showAll", { count: options.length })}
        </button>
      ) : null}
    </div>
  );
}

function NicheRow({ id, value, name, count, disabled }: { id: string; value: string; name: string; count: number; disabled?: boolean }) {
  return (
    <label htmlFor={id} className={FILTER_ROW}>
      <RadioGroupItem
        id={id}
        value={value}
        disabled={disabled}
        className={cn(FILTER_CONTROL, "data-[state=checked]:bg-surface dark:data-[state=checked]:bg-surface [&_svg]:fill-ink-900 [&_svg]:text-ink-900")}
      />
      <span className="min-w-0">{name}</span>
      <FilterCount value={count} />
    </label>
  );
}
