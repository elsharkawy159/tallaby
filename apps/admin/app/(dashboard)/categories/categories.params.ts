import type { RawSearchParams } from "../_components/data-table/search-params";
import type { Locale } from "./categories.types";

const DEFAULT_LIMIT = 1000;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const positive = (value: string | undefined) => {
  const parsed = Number.parseInt(value ?? "", 10);
  return parsed > 0 ? parsed : undefined;
};

/** URL params of the main categories: `locale` (the language names show in), `search`, `page`, `limit`. */
export function parseCategoriesParams(searchParams: RawSearchParams) {
  const locale: Locale = first(searchParams.locale) === "ar" ? "ar" : "en";
  const limit = positive(first(searchParams.limit)) ?? DEFAULT_LIMIT;
  return {
    locale,
    search: first(searchParams.search)?.trim() || undefined,
    limit,
    offset: ((positive(first(searchParams.page)) ?? 1) - 1) * limit,
  };
}
