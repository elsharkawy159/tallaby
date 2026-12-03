"use client";

import * as React from "react";
import { EMPTY_THEME_FILTERS, THEME_FILTER_PARAMS, parseThemeFilters, writeThemeFilters, type ThemeFilters } from "@/lib/themes/theme-filters.lib";
import type { ThemeListItem } from "@/lib/themes/themes.types";

/** Themes shown at first, and added by "Show more". */
const PAGE_SIZE = 24;

type View = { search: string; filters: ThemeFilters; shown: number };

/** The list as it was left, so Back from a theme finds it just as long and the browser can scroll to the same card. */
let lastView: View | null = null;

/**
 * The list page's filters and how many themes it shows. The URL is the state:
 * `syncFromUrl` reads it (the first load, Back, a link in the header) and
 * `setFilters` writes it with replaceState, so nothing is fetched again.
 */
export function useThemeFilters(themes: readonly ThemeListItem[]) {
  // `lastView` is only set in the browser, after hydration: the static page always starts with every theme.
  const [restored] = React.useState(() => (lastView && lastView.search === window.location.search ? lastView : null));
  const [filters, setState] = React.useState(restored?.filters ?? EMPTY_THEME_FILTERS);
  const [shown, setShown] = React.useState(restored?.shown ?? PAGE_SIZE);
  /** The query these filters stand for. */
  const search = React.useRef(restored?.search ?? "");

  React.useEffect(() => {
    lastView = { search: search.current, filters, shown };
  }, [filters, shown]);

  const syncFromUrl = React.useCallback(() => {
    if (window.location.search === search.current) return;
    search.current = window.location.search;
    setState(parseThemeFilters(window.location.search, themes));
    setShown(PAGE_SIZE);
  }, [themes]);

  const setFilters = React.useCallback((next: ThemeFilters) => {
    setState(next);
    setShown(PAGE_SIZE);
    const params = new URLSearchParams(window.location.search);
    for (const name of THEME_FILTER_PARAMS) params.delete(name);
    for (const [name, value] of writeThemeFilters(next)) params.set(name, value);
    const query = params.toString();
    try {
      window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
    } catch {
      // Safari allows 100 of these in 30 seconds; the next change writes the URL again.
    }
    search.current = window.location.search;
  }, []);

  const showMore = React.useCallback(() => setShown((count) => count + PAGE_SIZE), []);

  return { filters, setFilters, syncFromUrl, shown, showMore };
}
