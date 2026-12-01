"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { souqQueryToSearchParams, type SouqQuery, type SouqSort } from "@workspace/lib/souq";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

const SORTS: SouqSort[] = ["relevance", "newest", "price_asc", "price_desc", "best_selling", "top_rated"];

/** Changing the sort navigates to the same filters with the new sort, back on page 1. */
export function SouqSort({ query, basePath, locale }: { query: SouqQuery; basePath: string; locale: SouqLocale }) {
  const t = useTranslations("souq.sort");
  const router = useRouter();
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">{t("label")}</span>
      <select
        value={query.sort}
        onChange={(e) => {
          const sort = SORTS.find((s) => s === e.target.value) ?? "relevance";
          router.push(souqHref(locale, basePath, souqQueryToSearchParams({ ...query, sort, page: 1 })));
        }}
        className="h-9 rounded-lg border bg-background px-2"
      >
        {SORTS.map((s) => (
          <option key={s} value={s}>
            {t(s)}
          </option>
        ))}
      </select>
    </label>
  );
}
