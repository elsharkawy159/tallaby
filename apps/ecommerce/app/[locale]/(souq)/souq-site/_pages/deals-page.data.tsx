import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { parseSouqQuery, SOUQ_THIN_CATEGORY_MIN } from "@workspace/lib/souq";
import { getSouqFacets, getSouqListing } from "@workspace/lib/souq/server";
import { SouqListing } from "@/components/souq/souq-listing";
import { isSouqIndexable } from "@/lib/souq/souq-indexable.server";
import { souqProductHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqItemListJsonLd } from "@/lib/souq/souq-jsonld.lib";
import { souqShareImage, souqSocialMetadata } from "@/lib/souq/souq-meta.lib";
import { souqPagedTitle } from "@/lib/souq/souq-page.lib";
import { JsonLd } from "@/components/seo/json-ld";
import { souqPageMetadata } from "@/lib/souq/souq-seo.lib";
import type { SouqRawQuery } from "./souq-page-props";

/**
 * The deals page. Two routes render it (lib/souq-routing.ts): the clean URL
 * from `cached/deals` (ISR) and a filtered one from `deals` (dynamic).
 */

const SCOPE = { dealsOnly: true } as const;

async function pageLocale(): Promise<SouqLocale> {
  return (await getLocale()) === "en" ? "en" : "ar";
}

/** Every product here is on sale: the "on sale" filter is hidden and ignored. */
const dealsQuery = (raw: SouqRawQuery) => ({ ...parseSouqQuery(raw), onSale: false });

export async function souqDealsMetadata(raw: SouqRawQuery): Promise<Metadata> {
  const query = dealsQuery(raw);
  const [t, locale, indexable, all] = await Promise.all([
    getTranslations("souq.deals"),
    pageLocale(),
    isSouqIndexable(),
    // The cached first page (the same read the clean page makes), for its total.
    getSouqListing(parseSouqQuery({}), SCOPE, "ar"),
  ]);
  const seo = souqPageMetadata({
    indexable,
    kind: "listing",
    locale,
    path: "/deals",
    query,
    thin: all.total < SOUQ_THIN_CATEGORY_MIN,
  });
  const title = souqPagedTitle(t("metaTitle"), query.page, locale);
  const description = t("metaDescription");
  // The first deal's photo (Souq has no share image of its own yet).
  const image = all.items.map((card) => souqShareImage(card.imageKey, "products")).find(Boolean) ?? null;
  return {
    title: { absolute: title },
    description,
    ...seo,
    ...souqSocialMetadata({ locale, url: seo.alternates.canonical, title, description, image }),
  };
}

export async function SouqDealsPageView({ raw }: { raw: SouqRawQuery }) {
  const locale = await pageLocale();
  const query = dealsQuery(raw);
  const [t, listing, facets] = await Promise.all([
    getTranslations("souq.deals"),
    getSouqListing(query, SCOPE, locale),
    getSouqFacets(query, SCOPE),
  ]);
  // A page past the last one is not a page (no soft 404).
  if (query.page > 1 && query.page > listing.pageCount) notFound();

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-3 px-3 py-4 md:space-y-4 md:px-6 md:py-6">
      {/* The deals style of the home band: deep teal with an amber top edge. */}
      <header className="space-y-1 rounded-xl border-t-4 border-(--souq-deal) bg-(--souq-brand-deep) px-4 py-4 text-white md:px-6 md:py-5">
        <h1 className="text-[22px] leading-[30px] font-bold md:text-[28px] md:leading-9">{t("title")}</h1>
        <p className="text-sm text-white/80">{t("intro")}</p>
      </header>
      <SouqListing query={query} listing={listing} facets={facets} basePath="/deals" locale={locale} hideOnSaleFilter />
      <JsonLd data={souqItemListJsonLd(listing.items.map((card) => souqProductHref(locale, card.storeSubdomain, card.slug)))} />
    </main>
  );
}
