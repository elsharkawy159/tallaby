import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { parseSouqQuery } from "@workspace/lib/souq";
import { getSouqFacets, getSouqListing } from "@workspace/lib/souq/server";
import { SouqListing } from "@/components/souq/souq-listing";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import type { SouqRawQuery } from "./souq-page-props";

/**
 * The deals page. Two routes render it (lib/souq-routing.ts): the clean URL
 * from `cached/deals` (ISR) and a filtered one from `deals` (dynamic).
 */

const SCOPE = { dealsOnly: true } as const;

export async function souqDealsMetadata(): Promise<Metadata> {
  const t = await getTranslations("souq.deals");
  return { title: { absolute: t("metaTitle") }, robots: { index: false, follow: false } };
}

export async function SouqDealsPageView({ raw }: { raw: SouqRawQuery }) {
  const locale: SouqLocale = (await getLocale()) === "en" ? "en" : "ar";
  // Every product here is on sale: the "on sale" filter is hidden and ignored.
  const query = { ...parseSouqQuery(raw), onSale: false };
  const [t, listing, facets] = await Promise.all([
    getTranslations("souq.deals"),
    getSouqListing(query, SCOPE, locale),
    getSouqFacets(query, SCOPE),
  ]);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("intro")}</p>
      </header>
      <SouqListing query={query} listing={listing} facets={facets} basePath="/deals" locale={locale} hideOnSaleFilter />
    </main>
  );
}
