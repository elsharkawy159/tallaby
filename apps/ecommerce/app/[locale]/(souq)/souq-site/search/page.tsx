import type { Metadata } from "next";
import { Suspense } from "react";
import { SouqPageFallback } from "@/components/souq/souq-page-fallback";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { parseSouqQuery, souqQueryToSearchParams } from "@workspace/lib/souq";
import { getSouqCategoryTree, getSouqFacets, getSouqListing } from "@workspace/lib/souq/server";
import { SouqCategoryChips } from "@/components/souq/souq-category-chips";
import { SouqEmpty } from "@/components/souq/souq-empty";
import { SouqBidiText } from "@/components/souq/souq-bidi-text";
import { SouqListing } from "@/components/souq/souq-listing";
import { SouqRail } from "@/components/souq/souq-rail";
import { souqCategoryName } from "@/lib/souq/souq-departments.lib";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqSearchScope } from "@/lib/souq/souq-search-scope.lib";
import { souqIsolate } from "@/lib/souq/souq-page.lib";
import { SOUQ_NOINDEX } from "@/lib/souq/souq-seo.lib";
import { souqSocialMetadata } from "@/lib/souq/souq-meta.lib";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const [t, localeRaw] = await Promise.all([getTranslations("souq.searchPage"), getLocale()]);
  const locale: SouqLocale = localeRaw === "en" ? "en" : "ar";
  const title = t("metaTitle");
  const description = t("metaDescription");
  return { title: { absolute: title }, description, robots: SOUQ_NOINDEX, ...souqSocialMetadata({ locale, title, description }) };
}

export default function SouqSearchPage(props: Props) {
  return (
    <Suspense fallback={<SouqPageFallback />}>
      <SouqSearchResults {...props} />
    </Suspense>
  );
}

async function SouqSearchResults({ searchParams }: Props) {
  const [raw, localeRaw] = await Promise.all([searchParams, getLocale()]);
  const locale: SouqLocale = localeRaw === "en" ? "en" : "ar";
  const tree = await getSouqCategoryTree();
  // The header's department scope (`dept`).
  const { dept, query, scope, redirectTo } = souqSearchScope(tree, parseSouqQuery(raw), locale);
  if (redirectTo) redirect(redirectTo);
  const [t, tl, listing, facets] = await Promise.all([
    getTranslations("souq.searchPage"),
    getTranslations("souq.listing"),
    query.q ? getSouqListing(query, scope, locale) : null,
    query.q ? getSouqFacets(query, scope) : null,
  ]);
  const deptName = dept ? souqIsolate(souqCategoryName(dept, locale)) : null;

  const departments = (
    <nav aria-label={t("departments")} className="souq-panel space-y-3 px-4 py-4 md:px-6">
      <h2 className="text-[17px] font-bold text-(--souq-ink) md:text-xl">{t("departments")}</h2>
      <SouqCategoryChips nodes={tree} locale={locale} />
    </nav>
  );

  if (!query.q || !listing || !facets) {
    return (
      <main className="mx-auto w-full max-w-[1440px] space-y-3 px-3 py-4 md:space-y-4 md:px-6 md:py-6">
        <header className="space-y-1">
          <h1 className="text-[22px] leading-[30px] font-bold text-(--souq-ink) md:text-[28px] md:leading-9">{t("promptTitle")}</h1>
          <p className="text-sm text-(--souq-muted)">{t("promptHint")}</p>
        </header>
        {departments}
      </main>
    );
  }

  // No match for the words at all (filters aside): suggest the departments instead.
  const noMatch = facets.stores.length === 0;
  // No match: the most-ordered products of the whole Souq (the home page's cached read) under the departments.
  const popular = noMatch ? await getSouqListing({ ...parseSouqQuery({}), sort: "best_selling" }, {}, locale) : null;
  const q = souqIsolate(query.q);
  const title = noMatch
    ? deptName
      ? t("noResultsInTitle", { q, dept: deptName })
      : t("noResultsTitle", { q })
    : deptName
      ? t("titleIn", { q, dept: deptName })
      : t("title", { q });
  const everywhere = souqHref(locale, "/search", souqQueryToSearchParams({ ...query, dept: null, page: 1 }));
  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-3 px-3 py-4 md:space-y-4 md:px-6 md:py-6">
      <div className="space-y-1">
        <h1 className="text-[22px] leading-[30px] font-bold break-words text-(--souq-ink) md:text-[28px] md:leading-9">
          <SouqBidiText text={title} />
        </h1>
        {deptName ? (
          <Link href={everywhere} className="text-sm font-medium text-(--souq-brand) hover:underline">
            {t("searchEverywhere")}
          </Link>
        ) : null}
      </div>
      {noMatch ? (
        <>
          <SouqEmpty />
          {departments}
          {popular ? <SouqRail title={tl("popular")} href={null} cards={popular.items.slice(0, 12)} locale={locale} /> : null}
        </>
      ) : (
        <SouqListing query={query} listing={listing} facets={facets} basePath="/search" locale={locale} />
      )}
    </main>
  );
}
