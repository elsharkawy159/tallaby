"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { TemplatePreviewCard } from "@/components/marketing/templates/template-preview-card";
import { ThemeStars } from "./theme-stars";
import { themeDemoSrc } from "@workspace/lib/store-sites/theme-demo";
import { EMPTY_THEME_FILTERS, activeFilterCount, clearOptions, filterThemes, type ThemeFilters } from "@/lib/themes/theme-filters.lib";
import type { ThemeListItem } from "@/lib/themes/themes.types";
import { ThemeFilterPanel } from "./theme-filter-panel.client";
import { ThemeActiveChips, ThemeFilterSheet, ThemeSearch, ThemeSortSelect } from "./theme-toolbar.client";
import { useThemeFilters } from "./use-theme-filters.client";

/** A card's width, so the browser picks the right shot: three across beside the sidebar, two on tablets, one on phones. */
const CARD_SIZES = "(min-width: 1280px) calc((min(100vw, 1400px) - 448px) / 3), (min-width: 1081px) calc((100vw - 416px) / 2), (min-width: 641px) calc(50vw - 40px), 100vw";

/** The cards a wide screen opens with. */
const EAGER_CARDS = 3;

/** Tells the list that the URL changed. On its own in a Suspense: useSearchParams would keep the whole list out of the static page. */
function UrlSync({ onChange }: { onChange: () => void }) {
  const params = useSearchParams();
  React.useEffect(onChange, [params, onChange]);
  return null;
}

/**
 * /themes: the search, the filters (a sidebar from 1081px, a sheet below) and
 * the cards, 24 at a time. Every card is in the server's HTML, the later ones
 * hidden, so every theme page is linked from here.
 */
export function ThemeGallery({ themes }: { themes: ThemeListItem[] }) {
  const t = useTranslations("themes.list");
  const tFilters = useTranslations("themes.filters");
  const tIndustries = useTranslations("themes.industries");
  const locale = useLocale();
  const dir = locale === "ar" ? "rtl" : "ltr";
  const { filters, setFilters, syncFromUrl, shown, showMore } = useThemeFilters(themes);
  const top = React.useRef<HTMLDivElement>(null);

  /** New results start at their top: a filter picked far down the page would leave the visitor past the end of a short list. */
  const change = (next: ThemeFilters) => {
    setFilters(next);
    if (top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView({ block: "start" });
  };

  const matching = filterThemes(themes, filters, locale);
  const visible = matching.slice(0, shown);
  const visibleIds = new Set(visible.map((theme) => theme.id));
  const ordered = [...visible, ...themes.filter((theme) => !visibleIds.has(theme.id))];
  const active = activeFilterCount(filters) > 0;
  const nicheName = themes.flatMap((theme) => theme.niches).find((niche) => niche.id === filters.niche)?.name ?? null;

  const panel = (idPrefix: string) => <ThemeFilterPanel idPrefix={idPrefix} dir={dir} locale={locale} themes={themes} filters={filters} onChange={change} />;

  return (
    <div ref={top} className="scroll-mt-[76px] min-[1081px]:grid min-[1081px]:grid-cols-[264px_minmax(0,1fr)] min-[1081px]:items-start min-[1081px]:gap-10">
      <React.Suspense fallback={null}>
        <UrlSync onChange={syncFromUrl} />
      </React.Suspense>

      <aside
        aria-labelledby="theme-filters-title"
        className="-ms-2 hidden [scrollbar-color:var(--line-strong)_transparent] [scrollbar-width:thin] min-[1081px]:sticky min-[1081px]:top-[64px] min-[1081px]:block min-[1081px]:max-h-[calc(100dvh-64px)] min-[1081px]:overflow-y-auto min-[1081px]:pe-2 min-[1081px]:pt-2 min-[1081px]:pb-6"
      >
        <div className="mb-2 flex h-9 items-center justify-between gap-3 px-2">
          <h2 id="theme-filters-title" className="text-[17px] font-bold text-ink-900">
            {tFilters("title")}
          </h2>
          {active ? (
            <button type="button" onClick={() => change(clearOptions(filters))} className="text-sm font-semibold text-ink-brand underline-offset-4 hover:underline">
              {tFilters("clearAll")}
            </button>
          ) : null}
        </div>
        {panel("side")}
      </aside>

      <div className="min-w-0">
        <ThemeSearch filters={filters} onChange={change} />

        {/* Stays under the header below 1081px, so the filters are one tap away anywhere in the list. */}
        <div className="sticky top-[64px] z-30 -mx-4 mt-2 mb-3 flex items-center gap-2.5 bg-(--page) px-4 py-2 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10 min-[1081px]:static min-[1081px]:mx-0 min-[1081px]:mt-3 min-[1081px]:px-0">
          <ThemeFilterSheet filters={filters} onChange={change} dir={dir} count={matching.length}>
            {panel("sheet")}
          </ThemeFilterSheet>
          <p aria-live="polite" className="min-w-0 truncate text-sm font-semibold text-ink-600">
            {t("count", { count: matching.length })}
          </p>
          <div className="ms-auto flex-none">
            <ThemeSortSelect filters={filters} onChange={change} />
          </div>
        </div>

        <ThemeActiveChips filters={filters} onChange={change} nicheName={nicheName} />

        {matching.length ? null : (
          <div className="flex flex-col items-center rounded-card-sm bg-surface-muted px-6 py-16 text-center">
            <h2 className="text-xl font-bold text-ink-900">{t("emptyTitle")}</h2>
            <p className="mt-2 mb-6 max-w-[420px] text-pretty text-ink-600">{t("emptyBody")}</p>
            <CtaButton type="button" onClick={() => change({ ...EMPTY_THEME_FILTERS, sort: filters.sort })}>
              {tFilters("clearAll")}
            </CtaButton>
          </div>
        )}

        <div className="grid gap-x-6 gap-y-10 min-[641px]:grid-cols-2 min-[1081px]:gap-x-8 min-[1081px]:gap-y-14 min-[1280px]:grid-cols-3">
          {ordered.map((theme, index) => (
            <TemplatePreviewCard
              key={theme.id}
              hidden={!visibleIds.has(theme.id)}
              href={`/themes/${theme.id}`}
              name={theme.name}
              tag={theme.niches[0]?.name ?? tIndustries(theme.category)}
              linkLabel={[t("viewNamed", { name: theme.name }), theme.rating && t("rating", theme.rating)].filter(Boolean).join(". ")}
              badge={t("free")}
              rating={theme.rating ? <ThemeStars rating={theme.rating} label={t("rating", theme.rating)} /> : null}
              shot={theme.shot}
              liveSrc={themeDemoSrc({ locale, key: theme.id, thumb: true, edition: theme.edition })}
              sizes={CARD_SIZES}
              eager={index < EAGER_CARDS}
            />
          ))}
        </div>

        {matching.length > visible.length ? (
          <div className="mt-12 flex flex-col items-center gap-3">
            <p className="text-sm text-ink-500">{t("progress", { shown: visible.length, total: matching.length })}</p>
            <CtaButton type="button" tone="outline" onClick={showMore}>
              {t("more")}
            </CtaButton>
          </div>
        ) : null}
      </div>
    </div>
  );
}
