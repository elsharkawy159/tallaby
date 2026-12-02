import type { Metadata } from "next";
import { SearchIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { findSouqCategory, parseSouqQuery, souqSubtreePhoto } from "@workspace/lib/souq";
import {
  getSouqCategoryTree,
  getSouqFacets,
  getSouqListing,
  getSouqStoreCategoryPhotos,
  getSouqStoreBySubdomain,
} from "@workspace/lib/souq/server";
import { storeLocalePrefix, storeUrl } from "@workspace/lib/storefront";
import { SouqImage } from "@/components/souq/souq-image.client";
import { SouqBidiText } from "@/components/souq/souq-bidi-text";
import { SouqCircleLinks } from "@/components/souq/souq-category-chips";
import { SouqListing } from "@/components/souq/souq-listing";
import { souqImageSrc, SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { souqCategoryHref, souqHref, souqProductHref, souqStoreHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqBreadcrumbJsonLd, souqItemListJsonLd } from "@/lib/souq/souq-jsonld.lib";
import { souqShareImage, souqSocialMetadata, souqStoreDescription } from "@/lib/souq/souq-meta.lib";
import { souqStoreLink } from "@/lib/souq/souq-store-link.lib";
import { souqMonthYear } from "@/lib/souq/souq-stores.lib";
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

/**
 * Store page v2 (design proposal §8): the banner header (a deep-teal block with
 * the store's initial when it has no banner), logo over the banner's edge,
 * name, product count and «على طلبي منذ …» (the store's `created_at`), the
 * followed «زيارة المتجر» link with the Souq attribution (B4), a search inside
 * the store (`q` on this page, scoped to the store), its categories as circles,
 * then the shared listing (C4).
 */
export async function SouqStorePageView({ subdomain, raw }: { subdomain: string; raw: SouqRawQuery }) {
  const locale = await pageLocale();
  const store = await getSouqStoreBySubdomain(subdomain);
  if (!store) notFound();
  // The page is the store: a store filter from the URL is ignored.
  const query = { ...parseSouqQuery(raw), stores: [] };
  const scope = { storeId: store.id };
  const [t, tree, listing, facets, storePhotos] = await Promise.all([
    getTranslations("souq"),
    getSouqCategoryTree(),
    getSouqListing(query, scope, locale),
    getSouqFacets(query, scope),
    getSouqStoreCategoryPhotos(store.id),
  ]);
  // A page past the last one is not a page (no soft 404).
  if (query.page > 1 && query.page > listing.pageCount) notFound();
  const chips = souqFacetCategoryChips(tree, facets.categories, locale);
  // Each circle shows this store's own first-added product of the category subtree, never another store's photo.
  const circleImage = (chip: (typeof chips)[number]) => {
    const node = findSouqCategory(tree, chip.slug)?.node;
    const photo = node ? souqSubtreePhoto(node, storePhotos) : null;
    const own = photo ? { key: photo.imageKey, bucket: "products" as const } : null;
    return own ? souqImageSrc(own.key, own.bucket) : null;
  };
  // A plain followed link to the store's home, with the Souq attribution (B4).
  const visitHref = souqStoreLink(`${storeUrl(store.subdomain, store.customDomain)}${storeLocalePrefix(locale, store.defaultLocale)}`);
  const storeParam = new URLSearchParams({ store: store.subdomain }).toString();
  const basePath = `/s/${encodeURIComponent(store.subdomain)}`;
  const banner = souqImageSrc(store.bannerUrl, "sellers");
  const logo = souqImageSrc(store.logoUrl, "sellers");
  const initial = store.name.trim().charAt(0);
  const since = souqMonthYear(store.createdAt, locale);
  const searchId = "souq-store-search";

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-3 px-3 py-4 md:space-y-4 md:px-6 md:py-6">
      <header className="souq-panel overflow-hidden">
        <div className="relative h-[120px] w-full overflow-hidden bg-(--souq-brand-deep) md:h-[200px]">
          {banner ? (
            <>
              <SouqImage image={banner} alt="" sizes={SOUQ_IMAGE_SIZES.banner} eager className="object-cover" />
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/45 to-transparent" />
            </>
          ) : (
            // No banner: the brand's deep teal with the store's initial, large and quiet.
            <span
              aria-hidden
              className="absolute inset-0 flex items-center justify-end overflow-hidden bg-[linear-gradient(120deg,#0d3a47,#1b6578)] pe-6 md:pe-16"
            >
              <span className="text-[150px] leading-none font-extrabold text-white/10 select-none md:text-[260px]">{initial}</span>
            </span>
          )}
        </div>
        <div className="flex flex-col gap-3 px-4 pb-4 md:flex-row md:items-end md:gap-5 md:px-6 md:pb-5">
          <span className="relative -mt-10 flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-(--souq-panel) bg-white shadow-sm md:-mt-12 md:size-[88px]">
            {logo ? (
              <SouqImage
                image={logo}
                alt={t("store.logo", { name: store.name })}
                sizes={SOUQ_IMAGE_SIZES.logoLarge}
                eager
                className="object-contain p-1.5"
              />
            ) : (
              <span aria-hidden className="text-3xl font-extrabold text-(--souq-brand)">
                {initial}
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="text-[22px] leading-[30px] font-bold break-words text-(--souq-ink) md:text-[28px] md:leading-9">
              <bdi>{store.name}</bdi>
            </h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-(--souq-muted)">
              <span className="font-semibold text-(--souq-ink)">{t("listing.count", { count: store.productCount })}</span>
              {since ? (
                <span className="border-s border-(--souq-line) ps-3">{t("store.since", { date: since })}</span>
              ) : null}
            </p>
            <p className="line-clamp-2 max-w-3xl text-[13px] leading-5 text-(--souq-muted)">
              <SouqBidiText
                text={souqStoreIntro(
                  { storeName: store.name, count: store.productCount, topCategories: chips.map((c) => c.label) },
                  locale,
                )}
              />
            </p>
          </div>
          {/* New tab like every "↗" store link (the product page's sold-by card). */}
          {/* eslint-disable-next-line react/jsx-no-target-blank -- followed on purpose; noopener without noreferrer: the store sees Souq as the referrer */}
          <a
            href={visitHref}
            target="_blank"
            rel="noopener"
            className="inline-flex h-11 w-full shrink-0 items-center justify-center rounded-lg bg-(--souq-brand) px-6 text-sm font-bold text-white transition hover:bg-(--souq-brand-deep) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--souq-brand) md:w-auto"
          >
            {t("store.visit")}
          </a>
        </div>
      </header>

      <section className="souq-panel space-y-3 px-3 py-3 md:px-5 md:py-4">
        <form action={souqStoreHref(locale, store.subdomain)} method="get" role="search" className="flex h-11 w-full max-w-xl overflow-hidden rounded-[10px] border border-(--souq-line) bg-(--souq-panel) focus-within:border-(--souq-brand) focus-within:ring-2 focus-within:ring-(--souq-brand)/20">
          <label htmlFor={searchId} className="sr-only">
            {t("store.search", { name: store.name })}
          </label>
          <input
            id={searchId}
            type="search"
            name="q"
            defaultValue={query.q ?? ""}
            maxLength={64}
            placeholder={t("store.search", { name: store.name })}
            className="min-w-0 flex-1 bg-transparent px-3 text-sm text-(--souq-ink) outline-none placeholder:text-(--souq-muted)"
          />
          <button
            type="submit"
            aria-label={t("store.searchSubmit")}
            className="flex w-12 shrink-0 items-center justify-center bg-(--souq-brand) text-white transition hover:bg-(--souq-brand-deep)"
          >
            <SearchIcon className="size-5" strokeWidth={2.4} aria-hidden />
          </button>
        </form>
        {chips.length > 0 ? (
          <nav aria-label={t("store.categories")}>
            <SouqCircleLinks
              items={chips.map((chip) => ({
                id: chip.id,
                href: `${souqCategoryHref(locale, chip.slug)}?${storeParam}`,
                name: chip.label,
                count: chip.count,
                image: circleImage(chip),
              }))}
            />
          </nav>
        ) : null}
      </section>

      <SouqListing query={query} listing={listing} facets={facets} basePath={basePath} locale={locale} hideStoreFilter />
      <JsonLd
        data={[
          souqBreadcrumbJsonLd([
            { label: t("category.home"), href: souqHref(locale, "/") },
            { label: t("stores.title"), href: souqHref(locale, "/stores") },
            { label: store.name, href: null },
          ]),
          souqItemListJsonLd(listing.items.map((card) => souqProductHref(locale, card.storeSubdomain, card.slug))),
        ]}
      />
    </main>
  );
}
