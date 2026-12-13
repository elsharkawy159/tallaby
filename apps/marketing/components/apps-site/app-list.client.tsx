"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { AppCategory } from "@workspace/apps";
import { cn } from "@workspace/ui/lib/utils";
import { CtaButton } from "@/components/marketing/site/cta-button";
import type { AppListItem } from "@/lib/apps-site/apps-catalog";
import { APP_SEARCH_SUGGESTIONS } from "@/lib/apps-site/apps-search.lib";
import { appPath, appsPath } from "@/lib/apps-site/apps-urls.lib";
import { THEME_SEARCH_MAX, searchIn } from "@/lib/themes/theme-filters.lib";
import { AppRow } from "./app-row";

type Filters = { q: string; category: AppCategory | null };

/** Tells the list that the URL changed. On its own in a Suspense: useSearchParams would keep the whole list out of the static page. */
function UrlSync({ onChange }: { onChange: () => void }) {
  const params = useSearchParams();
  React.useEffect(onChange, [params, onChange]);
  return null;
}

/**
 * /all: every app, with a search and one category at a time, both in the URL
 * (?q=&category=). Every row is in the server's HTML, so every app is linked
 * from here.
 */
export function AppList({ apps }: { apps: (AppListItem & { logo: React.ReactNode })[] }) {
  const t = useTranslations("apps.list");
  const tCategories = useTranslations("apps.categories");
  const locale = useLocale();
  const [{ q, category }, setFilters] = React.useState<Filters>({ q: "", category: null });
  const categories = [...new Set(apps.map((app) => app.category))];

  const syncFromUrl = React.useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    const asked = params.get("category");
    setFilters({ q: (params.get("q") ?? "").slice(0, THEME_SEARCH_MAX), category: apps.find((app) => app.category === asked)?.category ?? null });
  }, [apps]);

  const change = (next: Filters) => {
    setFilters(next);
    const params = new URLSearchParams(window.location.search);
    for (const name of ["q", "category"] as const) {
      if (next[name]) params.set(name, next[name]);
      else params.delete(name);
    }
    try {
      window.history.replaceState(null, "", `${window.location.pathname}${params.size ? `?${params}` : ""}`);
    } catch {
      // Safari allows 100 of these in 30 seconds; the next change writes the URL again.
    }
  };

  const found = apps.filter(searchIn(apps, q));
  const shown = new Set(found.filter((app) => !category || app.category === category).map((app) => app.id));
  const chip = (value: AppCategory | null, label: string) => (
    <button
      key={label}
      type="button"
      aria-pressed={category === value}
      onClick={() => change({ q, category: value })}
      className="h-11 flex-none rounded-full border border-line-strong px-4 text-[14.5px] font-semibold text-ink-700 hover:border-ink-brand aria-pressed:border-teal-900 aria-pressed:bg-teal-900 aria-pressed:text-white"
    >
      {label}
    </button>
  );

  return (
    <div>
      <React.Suspense fallback={null}>
        <UrlSync onChange={syncFromUrl} />
      </React.Suspense>

      <div role="search" className="relative max-w-[560px]">
        <Search aria-hidden className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-400" />
        <input
          type="search"
          value={q}
          maxLength={THEME_SEARCH_MAX}
          autoComplete="off"
          aria-label={t("searchLabel")}
          placeholder={t("searchPlaceholder")}
          onChange={(event) => change({ q: event.target.value, category })}
          className="h-[52px] w-full rounded-full border border-line-strong bg-surface ps-12 pe-12 text-base text-ellipsis text-ink-900 placeholder:text-ink-500 hover:border-teal-300 focus-visible:rounded-full dark:hover:border-ink-400 [&::-webkit-search-cancel-button]:hidden"
        />
        {q ? (
          <button type="button" aria-label={t("searchClear")} onClick={() => change({ q: "", category })} className="absolute end-1 top-1 grid size-11 place-items-center rounded-full text-ink-500 hover:text-ink-900">
            <X aria-hidden className="size-[18px]" />
          </button>
        ) : null}
      </div>

      <div role="group" aria-label={t("categories")} className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 min-[1081px]:mx-0 min-[1081px]:flex-wrap min-[1081px]:px-0">
        {chip(null, t("allCategories"))}
        {categories.map((value) => chip(value, tCategories(`${value}.name`)))}
      </div>

      <p aria-live="polite" className="mt-5 mb-2 text-sm font-semibold text-ink-600">
        {t("count", { count: shown.size })}
      </p>

      {shown.size ? null : (
        <div className="flex flex-col items-center rounded-card-sm bg-surface-muted px-6 py-16 text-center">
          <h2 className="text-xl font-bold text-ink-900">{t("emptyTitle")}</h2>
          <p className="mt-2 max-w-[420px] text-pretty text-ink-600">{t("emptyBody")}</p>
          <div role="group" aria-label={t("suggestionsLabel")} className="mt-5 mb-7 flex flex-wrap items-center justify-center gap-2">
            <span aria-hidden className="text-sm font-semibold text-ink-500">
              {t("suggestionsLabel")}
            </span>
            {APP_SEARCH_SUGGESTIONS.map((id) => {
              const word = t(`suggestions.${id}`);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => change({ q: word, category: null })}
                  className="h-11 rounded-full border border-line-strong bg-surface px-4 text-[14.5px] font-semibold text-ink-700 hover:border-ink-brand hover:text-ink-900"
                >
                  {word}
                </button>
              );
            })}
          </div>
          <CtaButton type="button" onClick={() => change({ q: "", category: null })}>
            {t("showAll")}
          </CtaButton>
        </div>
      )}

      <ul className="grid gap-x-10 gap-y-2 min-[641px]:grid-cols-2 min-[1081px]:grid-cols-3">
        {apps.map((app) => (
          <li key={app.id} className={cn(!shown.has(app.id) && "hidden")}>
            <AppRow href={appsPath(locale, appPath(app.slug))} name={app.name} summary={app.summary} soon={app.availability === "open" ? null : t("soon")} logo={app.logo} />
          </li>
        ))}
      </ul>
    </div>
  );
}
