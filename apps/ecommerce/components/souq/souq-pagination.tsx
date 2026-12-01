import Link from "next/link";
import { useTranslations } from "next-intl";
import { souqQueryToSearchParams, type SouqQuery } from "@workspace/lib/souq";
import { souqPageLinks } from "@/lib/souq/souq-paging.lib";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

/** Numbered, crawlable page links. A page past the end still links to the real pages. */
export function SouqPagination({
  query,
  pageCount,
  basePath,
  locale,
}: {
  query: SouqQuery;
  pageCount: number;
  basePath: string;
  locale: SouqLocale;
}) {
  const t = useTranslations("souq.listing");
  if (pageCount <= 1) return null;
  const current = Math.min(Math.max(1, query.page), pageCount);
  const href = (page: number) => souqHref(locale, basePath, souqQueryToSearchParams({ ...query, page }));
  const item = "inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 text-sm";

  return (
    <nav aria-label={t("pages")} className="flex flex-wrap items-center justify-center gap-2">
      {current > 1 ? (
        <Link href={href(current - 1)} rel="prev" className={item}>
          {t("prev")}
        </Link>
      ) : null}
      {souqPageLinks(current, pageCount).map((p, i) =>
        p === "gap" ? (
          <span key={`gap-${i}`} aria-hidden className="px-1 text-muted-foreground">
            …
          </span>
        ) : p === current ? (
          <span key={p} aria-current="page" className={`${item} border-primary bg-primary text-primary-foreground`}>
            {p}
          </span>
        ) : (
          <Link key={p} href={href(p)} aria-label={t("page", { n: p })} className={`${item} hover:bg-muted`}>
            {p}
          </Link>
        ),
      )}
      {current < pageCount ? (
        <Link href={href(current + 1)} rel="next" className={item}>
          {t("next")}
        </Link>
      ) : null}
    </nav>
  );
}
