import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { parseSouqQuery } from "@workspace/lib/souq";
import { getSouqCategoryTree, getSouqFacets, getSouqListing } from "@workspace/lib/souq/server";
import { SouqCategoryChips } from "@/components/souq/souq-category-chips";
import { SouqEmpty } from "@/components/souq/souq-empty";
import { SouqListing } from "@/components/souq/souq-listing";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqIsolate } from "@/lib/souq/souq-page.lib";
import { SOUQ_NOINDEX } from "@/lib/souq/souq-seo.lib";
import { souqSocialMetadata } from "@/lib/souq/souq-meta.lib";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const SCOPE = {} as const;

export async function generateMetadata(): Promise<Metadata> {
  const [t, localeRaw] = await Promise.all([getTranslations("souq.searchPage"), getLocale()]);
  const locale: SouqLocale = localeRaw === "en" ? "en" : "ar";
  const title = t("metaTitle");
  const description = t("metaDescription");
  return { title: { absolute: title }, description, robots: SOUQ_NOINDEX, ...souqSocialMetadata({ locale, title, description }) };
}

export default async function SouqSearchPage({ searchParams }: Props) {
  const [raw, localeRaw] = await Promise.all([searchParams, getLocale()]);
  const locale: SouqLocale = localeRaw === "en" ? "en" : "ar";
  const query = parseSouqQuery(raw);
  const [t, tree, listing, facets] = await Promise.all([
    getTranslations("souq.searchPage"),
    getSouqCategoryTree(),
    query.q ? getSouqListing(query, SCOPE, locale) : null,
    query.q ? getSouqFacets(query, SCOPE) : null,
  ]);

  const departments = (
    <nav aria-label={t("departments")} className="space-y-2">
      <h2 className="font-semibold">{t("departments")}</h2>
      <SouqCategoryChips nodes={tree} locale={locale} />
    </nav>
  );

  if (!query.q || !listing || !facets) {
    return (
      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-bold">{t("promptTitle")}</h1>
          <p className="text-sm text-muted-foreground">{t("promptHint")}</p>
        </header>
        {departments}
      </main>
    );
  }

  // No match for the words at all (filters aside): suggest the departments instead.
  const noMatch = facets.stores.length === 0;
  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
      <h1 className="text-2xl font-bold break-words">
        {noMatch ? t("noResultsTitle", { q: souqIsolate(query.q) }) : t("title", { q: souqIsolate(query.q) })}
      </h1>
      {noMatch ? (
        <>
          <SouqEmpty />
          {departments}
        </>
      ) : (
        <SouqListing query={query} listing={listing} facets={facets} basePath="/search" locale={locale} />
      )}
    </main>
  );
}
