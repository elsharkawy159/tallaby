import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { parseSouqQuery } from "@workspace/lib/souq";
import {
  getSouqCategoryTree,
  getSouqFacets,
  getSouqListing,
  getSouqStoreBySubdomain,
} from "@workspace/lib/souq/server";
import { storeLocalePrefix, storeUrl } from "@workspace/lib/storefront";
import { SouqImage } from "@/components/souq/souq-image.client";
import { SouqBidiText } from "@/components/souq/souq-bidi-text";
import { SouqListing } from "@/components/souq/souq-listing";
import { souqImageSrc, SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { souqCategoryHref, souqHref, souqProductHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqBreadcrumbJsonLd, souqItemListJsonLd } from "@/lib/souq/souq-jsonld.lib";
import { souqShareImage, souqSocialMetadata, souqStoreDescription } from "@/lib/souq/souq-meta.lib";
import { souqStoreLink } from "@/lib/souq/souq-store-link.lib";
import { JsonLd } from "@/components/seo/json-ld";
import { isSouqIndexable } from "@/lib/souq/souq-indexable.server";
import { souqFacetCategoryChips, souqStoreIntro, souqStoreTitle } from "@/lib/souq/souq-page.lib";
import { SOUQ_NOINDEX, souqPageMetadata } from "@/lib/souq/souq-seo.lib";
import type { SouqRawQuery } from "./souq-page-props";

/**
 * A store's Souq page. Two routes render it (lib/souq-routing.ts): the clean
 * URL from `cached/s/[subdomain]` (ISR) and a filtered one from `s/[subdomain]` (dynamic).
 */

async function pageLocale(): Promise<SouqLocale> {
  return (await getLocale()) === "en" ? "en" : "ar";
}

export async function souqStoreMetadata(subdomain: string, raw: SouqRawQuery): Promise<Metadata> {
  const [locale, store, indexable] = await Promise.all([pageLocale(), getSouqStoreBySubdomain(subdomain), isSouqIndexable()]);
  if (!store) return { title: { absolute: (await getTranslations("souq.notFound"))("metaTitle") }, robots: SOUQ_NOINDEX };
  // The page is the store: a store filter from the URL is ignored, as in the view.
  const query = { ...parseSouqQuery(raw), stores: [] };
  const title = souqStoreTitle(store.name, locale, query.page);
  // The clean first page's reads (cached, the same the clean page makes): its categories and first photo.
  const base = parseSouqQuery({});
  const scope = { storeId: store.id };
  const [tree, facets, listing] = await Promise.all([
    getSouqCategoryTree(),
    getSouqFacets(base, scope),
    getSouqListing(base, scope, locale),
  ]);
  const description = souqStoreDescription(
    {
      storeName: store.name,
      description: store.description,
      count: store.productCount,
      topCategories: souqFacetCategoryChips(tree, facets.categories, locale).map((c) => c.label),
    },
    locale,
  );
  const seo = souqPageMetadata({
    indexable,
    kind: "listing",
    locale,
    path: `/s/${encodeURIComponent(store.subdomain)}`,
    query,
  });
  const image =
    souqShareImage(store.bannerUrl, "sellers") ??
    souqShareImage(store.logoUrl, "sellers") ??
    listing.items.map((card) => souqShareImage(card.imageKey, "products")).find(Boolean) ??
    null;
  return {
    title: { absolute: title },
    description,
    ...seo,
    ...souqSocialMetadata({ locale, url: seo.alternates.canonical, title, description, image: image && { ...image, alt: store.name } }),
  };
}

export async function SouqStorePageView({ subdomain, raw }: { subdomain: string; raw: SouqRawQuery }) {
  const locale = await pageLocale();
  const store = await getSouqStoreBySubdomain(subdomain);
  if (!store) notFound();
  // The page is the store: a store filter from the URL is ignored.
  const query = { ...parseSouqQuery(raw), stores: [] };
  const scope = { storeId: store.id };
  const [t, tree, listing, facets] = await Promise.all([
    getTranslations("souq"),
    getSouqCategoryTree(),
    getSouqListing(query, scope, locale),
    getSouqFacets(query, scope),
  ]);
  // A page past the last one is not a page (no soft 404).
  if (query.page > 1 && query.page > listing.pageCount) notFound();
  const chips = souqFacetCategoryChips(tree, facets.categories, locale);
  // A plain followed link to the store's home, with the Souq attribution (B4).
  const visitHref = souqStoreLink(`${storeUrl(store.subdomain, store.customDomain)}${storeLocalePrefix(locale, store.defaultLocale)}`);
  const storeParam = new URLSearchParams({ store: store.subdomain }).toString();
  const banner = souqImageSrc(store.bannerUrl, "sellers");
  const logo = souqImageSrc(store.logoUrl, "sellers");

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-5 px-3 py-6 md:px-6">
      <header className="overflow-hidden rounded-2xl border bg-background">
        {banner ? (
          <div className="relative h-28 w-full bg-muted/40 sm:h-40 lg:h-52">
            <SouqImage image={banner} alt="" sizes={SOUQ_IMAGE_SIZES.banner} eager className="object-cover" />
          </div>
        ) : (
          <div className="h-16 bg-primary/10 sm:h-24" aria-hidden />
        )}
        <div className="flex flex-wrap items-center gap-4 p-4">
          <span className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-background">
            {logo ? (
              <SouqImage
                image={logo}
                alt={t("store.logo", { name: store.name })}
                sizes={SOUQ_IMAGE_SIZES.logoLarge}
                eager
                className="object-contain"
              />
            ) : (
              <span className="text-2xl font-bold text-primary">{store.name.trim().charAt(0)}</span>
            )}
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="text-2xl font-bold break-words">{store.name}</h1>
            <p className="text-sm text-muted-foreground">
              <SouqBidiText
                text={souqStoreIntro(
                  { storeName: store.name, count: store.productCount, topCategories: chips.map((c) => c.label) },
                  locale,
                )}
              />
            </p>
          </div>
          <a
            href={visitHref}
            className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 sm:w-auto"
          >
            {t("store.visit")}
          </a>
        </div>
      </header>

      {chips.length > 0 ? (
        <nav aria-label={t("store.categories")}>
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
            {chips.map((chip) => (
              <li key={chip.id} className="shrink-0">
                <Link
                  href={`${souqCategoryHref(locale, chip.slug)}?${storeParam}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-background px-4 text-sm transition hover:border-primary hover:text-primary"
                >
                  <span className="max-w-48 truncate">{chip.label}</span>
                  <span className="text-xs text-muted-foreground">{chip.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <SouqListing
        query={query}
        listing={listing}
        facets={facets}
        basePath={`/s/${encodeURIComponent(store.subdomain)}`}
        locale={locale}
        hideStoreFilter
      />
      <JsonLd
        data={[
          souqBreadcrumbJsonLd([
            { label: t("category.home"), href: souqHref(locale, "/") },
            { label: store.name, href: null },
          ]),
          souqItemListJsonLd(listing.items.map((card) => souqProductHref(locale, card.storeSubdomain, card.slug))),
        ]}
      />
    </main>
  );
}
