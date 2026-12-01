import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { parseSouqQuery, souqCategoryLinkTarget, souqDescendantIds } from "@workspace/lib/souq";
import { getSouqCategoryTree, getSouqListing, getSouqStores } from "@workspace/lib/souq/server";
import { SouqRail } from "@/components/souq/souq-rail";
import { SouqHomeBestSellers, type SouqBestSellersTab } from "@/components/souq/home/souq-home-best-sellers";
import { SouqHomeCircles } from "@/components/souq/home/souq-home-circles";
import { SouqHomeDealsBand } from "@/components/souq/home/souq-home-deals-band";
import { SouqHomeHero } from "@/components/souq/home/souq-home-hero";
import { SouqHomeQuads, type SouqHomeQuad } from "@/components/souq/home/souq-home-quads";
import { SouqHomeSellerBand } from "@/components/souq/home/souq-home-seller-band";
import { SouqHomeStores, type SouqHomeStore } from "@/components/souq/home/souq-home-stores";
import { souqCategoryName } from "@/lib/souq/souq-departments.lib";
import { souqCardPhotos, souqQuadTiles } from "@/lib/souq/souq-home.lib";
import { souqImageSrc } from "@/lib/souq/souq-image.lib";
import { souqCategoryHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqRoundedCount } from "@/lib/souq/souq-page.lib";
import { isSouqIndexable } from "@/lib/souq/souq-indexable.server";
import { souqPageMetadata } from "@/lib/souq/souq-seo.lib";
import { souqOrganizationJsonLd, souqWebsiteJsonLd } from "@/lib/souq/souq-jsonld.lib";
import { souqSocialMetadata } from "@/lib/souq/souq-meta.lib";
import { JsonLd } from "@/components/seo/json-ld";

const RAIL_SIZE = 12;
const HERO_PHOTOS = 3;
/** Departments with a quad card; their first page of products fills a quad short of sub-categories. */
const QUAD_DEPARTMENTS = 4;
const DEPARTMENT_RAILS = 3;
const BEST_SELLER_TABS = 3;
const STORES_SHOWN = 4;
const STORE_THUMBS = 3;

async function pageLocale(): Promise<SouqLocale> {
  return (await getLocale()) === "en" ? "en" : "ar";
}

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale, indexable] = await Promise.all([getTranslations("souq.home"), pageLocale(), isSouqIndexable()]);
  const seo = souqPageMetadata({ indexable, kind: "home", locale, path: "/" });
  const title = t("metaTitle");
  const description = t("metaDescription");
  return {
    title: { absolute: title },
    description,
    ...seo,
    // No Souq share image exists yet: the home card has none (a small card).
    ...souqSocialMetadata({ locale, url: seo.alternates.canonical, title, description }),
  };
}

/**
 * Souq home v2 (design proposal §4, F-118d). Every read is a cached catalog
 * read and none depends on the request, so the page stays one cached render
 * (ISR). Reads run in parallel: the department and store reads start as soon
 * as the tree and the store list arrive. Only the hero's first photo is eager.
 * Desktop order: hero row, deals, circles, quads, best sellers, stores, new
 * arrivals, department rails, seller band; phones put the circles first.
 */
export default async function SouqHomePage() {
  const locale = await pageLocale();
  const base = parseSouqQuery({});
  const treeRead = getSouqCategoryTree();
  const storesRead = getSouqStores();
  const departmentScope = (root: Awaited<typeof treeRead>[number]) => ({ categoryIds: souqDescendantIds(root) });

  const [t, tree, stores, deals, newest, best, departmentListings, departmentBest, storeListings] = await Promise.all([
    getTranslations("souq.home"),
    treeRead,
    storesRead,
    getSouqListing(base, { dealsOnly: true }, locale),
    getSouqListing({ ...base, sort: "newest" }, {}, locale),
    getSouqListing({ ...base, sort: "best_selling" }, {}, locale),
    treeRead.then((roots) =>
      Promise.all(roots.slice(0, QUAD_DEPARTMENTS).map((root) => getSouqListing(base, departmentScope(root), locale))),
    ),
    treeRead.then((roots) =>
      Promise.all(
        roots
          .slice(0, BEST_SELLER_TABS)
          .map((root) => getSouqListing({ ...base, sort: "best_selling" }, departmentScope(root), locale)),
      ),
    ),
    storesRead.then((list) =>
      // The store page's own default listing: the same cached read.
      Promise.all(list.slice(0, STORES_SHOWN).map((store) => getSouqListing(base, { storeId: store.id }, locale))),
    ),
  ]);

  // Roots arrive biggest first, so these are the top departments.
  const departmentHref = (root: (typeof tree)[number]) => souqCategoryHref(locale, souqCategoryLinkTarget(root).slug);

  // The hero shows the biggest discounts on the first page of deals, else the newest products.
  const heroCards = deals.items.length > 0
    ? [...deals.items].sort((a, b) => (b.discountPercent ?? 0) - (a.discountPercent ?? 0))
    : newest.items;
  const heroPhotos = souqCardPhotos(heroCards, locale, HERO_PHOTOS);

  const quads: SouqHomeQuad[] = tree.slice(0, QUAD_DEPARTMENTS).flatMap((root, i) => {
    const tiles = souqQuadTiles(root, departmentListings[i]?.items ?? [], locale);
    return tiles.length > 0 ? [{ id: root.id, name: souqCategoryName(root, locale), href: departmentHref(root), tiles }] : [];
  });

  const bestTabs: SouqBestSellersTab[] = [
    { id: "all", label: t("bestAll"), cards: best.items, moreHref: null },
    ...tree.slice(0, BEST_SELLER_TABS).map((root, i) => ({
      id: root.id,
      label: souqCategoryName(root, locale),
      cards: departmentBest[i]?.items ?? [],
      moreHref: `${departmentHref(root)}?sort=best_selling`,
    })),
  ];

  const homeStores: SouqHomeStore[] = stores.slice(0, STORES_SHOWN).map((store, i) => ({
    store,
    thumbs: (storeListings[i]?.items ?? [])
      .flatMap((card) => {
        const image = souqImageSrc(card.imageKey);
        return image ? [{ key: card.id, image }] : [];
      })
      .slice(0, STORE_THUMBS),
  }));

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-3 py-3 md:gap-4 md:px-6 md:py-4">
      <JsonLd data={[souqWebsiteJsonLd(locale), souqOrganizationJsonLd(locale)]} />
      <h1 className="sr-only">{t("heading")}</h1>

      <SouqHomeHero
        locale={locale}
        departments={tree}
        photos={heroPhotos}
        dealsCount={souqRoundedCount(deals.total)}
        hasDeals={deals.items.length > 0}
      />
      <SouqHomeDealsBand cards={deals.items.slice(0, RAIL_SIZE)} locale={locale} />
      {/* Phones: the circles open the page, above the hero (proposal §4 phone sketch). */}
      <SouqHomeCircles departments={tree} locale={locale} className="max-lg:order-first" />
      <SouqHomeQuads quads={quads} />
      <SouqHomeBestSellers tabs={bestTabs} locale={locale} />
      <SouqHomeStores stores={homeStores} locale={locale} />
      <SouqRail title={t("newArrivals")} href={null} cards={newest.items.slice(0, RAIL_SIZE)} locale={locale} />
      {tree.slice(0, DEPARTMENT_RAILS).map((root, i) => (
        <SouqRail
          key={root.id}
          title={souqCategoryName(root, locale)}
          href={departmentHref(root)}
          cards={departmentListings[i]?.items.slice(0, RAIL_SIZE) ?? []}
          locale={locale}
        />
      ))}
      <SouqHomeSellerBand />
    </main>
  );
}
