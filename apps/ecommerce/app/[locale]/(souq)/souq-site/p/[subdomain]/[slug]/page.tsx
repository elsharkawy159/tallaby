import { cache, Suspense, type CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StarIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { parseSouqQuery, souqCategoryLinkTarget, type SouqCategoryNode } from "@workspace/lib/souq";
import { getSouqCategoryTree, getSouqListing, getSouqProductRef } from "@workspace/lib/souq/server";
import { getProductBySlug } from "@/actions/products";
import type { Product } from "@/components/product-page/product-page.types";
import { SouqBreadcrumb } from "@/components/souq/souq-breadcrumb";
import {
  SouqBuyBar,
  SouqBuyBox,
  SouqProductPrice,
  SouqProductProvider,
  SouqVariantPicker,
} from "@/components/souq/souq-product-buy.client";
import { SouqProductGallery } from "@/components/souq/souq-product-gallery.client";
import { SouqRail } from "@/components/souq/souq-rail";
import { SouqSoldBy } from "@/components/souq/souq-sold-by";
import { SouqStorePolicies } from "@/components/souq/souq-store-policies";
import { splitBulletPoint } from "@/lib/bullet-points";
import { souqCategoryName } from "@/lib/souq/souq-departments.lib";
import {
  souqCategoryHref,
  souqHref,
  souqStoreHref,
  storePageUrl,
  storeProductUrl,
  type SouqLocale,
} from "@/lib/souq/souq-links.lib";
import { souqProductView } from "@/lib/souq/souq-product.lib";
import { SOUQ_NOINDEX } from "@/lib/souq/souq-seo.lib";
import { souqStoreProductCanonical } from "@/lib/souq/souq-canonical.server";
import { souqBreadcrumbJsonLd } from "@/lib/souq/souq-jsonld.lib";
import { souqMetaDescription, souqShareImage, souqSocialMetadata } from "@/lib/souq/souq-meta.lib";
import { souqStoreLink } from "@/lib/souq/souq-store-link.lib";
import { JsonLd } from "@/components/seo/json-ld";
import { SouqPageFallback } from "@/components/souq/souq-page-fallback";
import { isPlaceholderParam, PLACEHOLDER_PARAM } from "@/lib/static-params.lib";

type Props = { params: Promise<{ subdomain: string; slug: string }> };

const RAIL_SIZE = 12;
/** Bullet points shown beside the photos; all of them are in the specs section. */
const KEY_POINTS = 5;

// The page reads no request data, so its shell is ISR: rendered on the first
// visit and refreshed with the catalog cache it reads (300 s, audit M2).
export function generateStaticParams() {
  return [{ subdomain: PLACEHOLDER_PARAM, slug: PLACEHOLDER_PARAM }];
}

async function pageLocale(): Promise<SouqLocale> {
  return (await getLocale()) === "en" ? "en" : "ar";
}

/**
 * The listed product and the store's own read of it (F-118d). The seller id
 * stays here: it goes to `getProductBySlug` on the server and nowhere else.
 * Null (a 404) unless the product is on Souq and the store still shows it.
 */
const loadProduct = cache(async (subdomain: string, slug: string, locale: SouqLocale) => {
  if (isPlaceholderParam(subdomain)) return null;
  const ref = await getSouqProductRef(subdomain, slug, locale);
  if (!ref) return null;
  const result = await getProductBySlug(ref.sellerId, ref.storeId, slug, locale);
  const product = result.success ? (result.data as Product | undefined) : undefined;
  // A slug two products of the store share opens the store's pick; it must be the listed one.
  if (!product || product.id !== ref.productId) return null;
  // The store page's own canonical for this product and language (B4, audit M3), never a chain.
  const canonical = await souqStoreProductCanonical({
    subdomain: ref.store.subdomain,
    sellerId: ref.sellerId,
    storeId: ref.storeId,
    productId: product.id,
    slug: product.slug || slug,
    locale,
  });
  // Links to the store: its canonical URL (else the plain product URL) with the Souq attribution.
  const storeHref = souqStoreLink(canonical ?? storeProductUrl(ref.store, product.slug || slug, locale));
  return { ref, product, canonical, storeHref };
});

function categoryPath(roots: SouqCategoryNode[], id: string): SouqCategoryNode[] {
  for (const node of roots) {
    if (node.id === id) return [node];
    const below = categoryPath(node.children, id);
    if (below.length > 0) return [node, ...below];
  }
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ subdomain, slug }, locale] = await Promise.all([params, pageLocale()]);
  const found = await loadProduct(subdomain, slug, locale);
  // Never indexed (D3, D11), but its links are followed (audit (c)).
  const robots = SOUQ_NOINDEX;
  if (!found) return { title: { absolute: (await getTranslations("souq.notFound"))("metaTitle") }, robots };
  const t = await getTranslations("souq.product");
  const title = t("metaTitle", { name: found.product.title });
  const description = souqMetaDescription(found.product.description);
  const photo = (found.product.images as string[] | undefined)?.find((i) => typeof i === "string" && i.trim());
  const image = souqShareImage(photo, "products");
  return {
    title: { absolute: title },
    ...(description && { description }),
    robots,
    // The store's product page is the real copy (D3); Souq gives no Product structured data (§9).
    // No store record: no canonical rather than a wrong one (audit (c)).
    ...(found.canonical && { alternates: { canonical: found.canonical } }),
    ...souqSocialMetadata({
      locale,
      url: found.canonical ?? undefined,
      title,
      description,
      image: image && { ...image, alt: found.product.title },
    }),
  };
}

/**
 * The product's read includes uncached data (the store page canonical's slug
 * lookups, a bundle's live stock) that a prerender may not keep, so the page
 * streams into the Souq shell (header, footer), which is kept per URL.
 */
export default async function SouqProductPage(props: Props) {
  const [{ subdomain, slug }, locale] = await Promise.all([props.params, pageLocale()]);
  // A product that is not on Souq is a real 404, decided before anything streams (cached read).
  if (isPlaceholderParam(subdomain) || !(await getSouqProductRef(subdomain, slug, locale))) notFound();
  return (
    <Suspense fallback={<SouqPageFallback />}>
      <SouqProductPageContent {...props} />
    </Suspense>
  );
}

async function SouqProductPageContent({ params }: Props) {
  const [{ subdomain, slug }, locale] = await Promise.all([params, pageLocale()]);
  const found = await loadProduct(subdomain, slug, locale);
  if (!found) notFound();
  const { ref, product, storeHref } = found;
  const { store } = ref;
  const view = souqProductView(product, locale);
  const defaultQuery = parseSouqQuery(new URLSearchParams());

  const [t, tree, fromStore, similar] = await Promise.all([
    getTranslations("souq"),
    getSouqCategoryTree(),
    getSouqListing(defaultQuery, { storeId: store.id }, locale),
    getSouqListing(defaultQuery, { categoryIds: [ref.categoryId] }, locale),
  ]);
  const others = (cards: typeof fromStore.items) => cards.filter((card) => card.id !== product.id).slice(0, RAIL_SIZE);
  const moreFromStore = others(fromStore.items);
  const moreIds = new Set(moreFromStore.map((card) => card.id));
  const similarCards = others(similar.items).filter((card) => !moreIds.has(card.id));

  const path = categoryPath(tree, ref.categoryId);
  const leaf = path.at(-1);
  // The category path only: the title is the h1 right below, and a long one would not fit a crumb.
  const crumbs = [
    { label: t("category.home"), href: souqHref(locale, "/") },
    ...path.map((node) => ({ label: souqCategoryName(node, locale), href: souqCategoryHref(locale, souqCategoryLinkTarget(node).slug) })),
  ];
  const sellerRating =
    product.seller?.storeRating != null && Number(product.seller.storeRating) > 0 && Number(product.seller.totalRatings ?? 0) > 0
      ? { average: Number(product.seller.storeRating), count: Number(product.seller.totalRatings) }
      : null;
  // The store's own pages, with the Souq attribution (B4).
  const storeLinks = {
    home: souqStoreLink(storePageUrl(store, "/", locale)),
    shipping: souqStoreLink(storePageUrl(store, "/shipping", locale)),
    returns: souqStoreLink(storePageUrl(store, "/returns", locale)),
  };
  const keyPoints = view.bulletPoints.slice(0, KEY_POINTS);
  // Anchors to the sections below (all content stays in the HTML).
  const sections = [
    view.descriptionHtml ? { id: "description", label: t("product.description") } : null,
    view.bulletPoints.length > 0 ? { id: "specs", label: t("product.details") } : null,
    { id: "ratings", label: t("product.reviews"), count: view.rating?.count },
  ].filter((s) => s !== null);
  // The grid rows the buy box spans from lg: the top panel, the anchors, each section.
  const buyBoxRows = 1 + (sections.length > 1 ? 1 : 0) + sections.length;

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-3 py-5 md:space-y-8 md:px-6 md:py-6">
      <SouqBreadcrumb items={crumbs} />

      <SouqProductProvider
        options={view.options}
        defaultOptionIndex={view.defaultOptionIndex}
        minQuantity={view.minQuantity}
        subdomain={store.subdomain}
        slug={slug}
        storeName={store.name}
        locale={locale}
      >
        {/*
          Gallery · details · buy box (design proposal §7). From lg the buy box is a
          column beside everything down to the ratings, sticky under the header;
          below lg it follows the details (phones buy from the bar).
        */}
        <div
          style={{ "--souq-buy-rows": buyBoxRows } as CSSProperties}
          className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_330px]"
        >
          <div className="souq-panel grid min-w-0 gap-6 p-4 md:grid-cols-2 md:p-6 lg:gap-8">
            <div className="min-w-0 md:sticky md:top-[120px] md:self-start">
              <SouqProductGallery images={view.images} name={view.title} />
            </div>

            <div className="min-w-0 space-y-4">
              <h1 dir="auto" className="text-xl leading-8 font-bold break-words text-(--souq-ink) md:text-2xl md:leading-9">
                {view.title}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {view.rating ? (
                  <a href="#ratings" className="inline-flex items-center gap-1 text-(--souq-muted) hover:text-(--souq-ink)">
                    <StarIcon className="size-4 fill-(--souq-star) text-(--souq-star)" aria-hidden />
                    <span className="font-semibold text-(--souq-ink)">{t("product.ratingOutOf", { rating: view.rating.average.toFixed(1) })}</span>
                    <span>({t("product.reviewCount", { count: view.rating.count })})</span>
                  </a>
                ) : null}
                <Link href={souqStoreHref(locale, store.subdomain)} className="text-(--souq-brand) hover:underline">
                  {t.rich("card.soldBy", { name: store.name, store: (chunks) => <bdi className="font-semibold">{chunks}</bdi> })}
                </Link>
              </div>
              <div className="border-t border-(--souq-line) pt-4">
                <SouqProductPrice />
              </div>
              <SouqVariantPicker />
              {keyPoints.length > 0 ? (
                <div className="space-y-2 border-t border-(--souq-line) pt-4">
                  <ul className="space-y-1.5 text-sm leading-6 text-(--souq-ink)">
                    {keyPoints.map((point, i) => (
                      <li key={i} className="flex gap-2.5">
                        <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-(--souq-brand)" />
                        <span dir="auto" className="min-w-0 break-words">
                          {point}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {view.bulletPoints.length > KEY_POINTS ? (
                    <a href="#specs" className="inline-flex min-h-9 items-center text-sm font-medium text-(--souq-brand) hover:underline">
                      {t("product.allSpecs")}
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>

          </div>

          <aside
            aria-label={t("product.buyBar")}
            className="souq-panel min-w-0 p-4 lg:sticky lg:top-[120px] lg:col-start-2 lg:self-start lg:[grid-row:1/span_var(--souq-buy-rows)]"
          >
            <SouqBuyBox>
              <SouqStorePolicies shippingHref={storeLinks.shipping} returnsHref={storeLinks.returns} />
              <SouqSoldBy store={store} rating={sellerRating} locale={locale} storeHomeHref={storeLinks.home} storeProductHref={storeHref} />
            </SouqBuyBox>
          </aside>

          {sections.length > 1 ? (
            <nav
              aria-label={t("product.sections")}
              className="souq-panel sticky top-[112px] z-30 min-w-0 flex gap-1 overflow-x-auto px-2 [scrollbar-width:none] md:top-[104px] [&::-webkit-scrollbar]:hidden"
            >
              {sections.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="inline-flex h-12 shrink-0 items-center gap-1 border-b-2 border-transparent px-3 text-sm font-semibold whitespace-nowrap text-(--souq-muted) hover:border-(--souq-brand) hover:text-(--souq-ink)"
                >
                  {section.label}
                  {"count" in section && section.count ? <span className="font-normal">({section.count})</span> : null}
                </a>
              ))}
            </nav>
          ) : null}

          {view.descriptionHtml ? (
            <section id="description" aria-labelledby="souq-description" className="souq-panel min-w-0 scroll-mt-[176px] space-y-3 p-4 md:p-6">
              <h2 id="souq-description" className="text-lg font-bold text-(--souq-ink)">
                {t("product.description")}
              </h2>
              <div
                dir="auto"
                className="rich-text-content max-w-[72ch] text-[15px] leading-7 break-words text-(--souq-ink)"
                // Sanitised by the store's product read (`describe` in lib/product-translations).
                dangerouslySetInnerHTML={{ __html: view.descriptionHtml }}
              />
            </section>
          ) : null}

          {view.bulletPoints.length > 0 ? (
            <section id="specs" aria-labelledby="souq-specs" className="souq-panel min-w-0 scroll-mt-[176px] space-y-3 p-4 md:p-6">
              <h2 id="souq-specs" className="text-lg font-bold text-(--souq-ink)">
                {t("product.details")}
              </h2>
              <ul className="max-w-3xl overflow-hidden rounded-xl border border-(--souq-line) text-sm">
                {view.bulletPoints.map((point, i) => {
                  const parts = splitBulletPoint(point);
                  return (
                    <li key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-3.5 py-2.5 odd:bg-(--souq-stage)">
                      {parts ? (
                        <>
                          <span dir="auto" className="text-(--souq-muted)">
                            {parts.label}
                          </span>
                          <span dir="auto" className="font-medium break-words text-(--souq-ink)">
                            {parts.value}
                          </span>
                        </>
                      ) : (
                        <span dir="auto" className="col-span-2 break-words text-(--souq-ink)">
                          {point}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          <section id="ratings" aria-labelledby="souq-ratings" className="souq-panel min-w-0 scroll-mt-[176px] space-y-3 p-4 md:p-6">
            <h2 id="souq-ratings" className="text-lg font-bold text-(--souq-ink)">
              {t("product.reviews")}
            </h2>
            {view.rating ? (
              <div className="flex max-w-3xl flex-col gap-4 rounded-xl border border-(--souq-line) p-4 sm:flex-row sm:items-center">
                <div className="shrink-0 text-center sm:w-36">
                  <p className="text-4xl font-extrabold text-(--souq-ink)">{view.rating.average.toFixed(1)}</p>
                  <p className="text-xs text-(--souq-muted)">{t("product.reviewCount", { count: view.rating.count })}</p>
                </div>
                <ul className="flex-1 space-y-1.5">
                  {view.rating.stars.map((count, i) => {
                    const stars = 5 - i;
                    const total = view.rating!.stars.reduce((a, b) => a + b, 0);
                    return (
                      <li key={stars} className="flex items-center gap-2 text-xs" aria-label={`${t("product.starsRow", { stars })}: ${count}`}>
                        <span className="w-14 shrink-0 text-(--souq-muted)">{t("product.starsRow", { stars })}</span>
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-(--souq-chip)">
                          <span className="block h-full rounded-full bg-(--souq-star)" style={{ width: `${total > 0 ? (count / total) * 100 : 0}%` }} />
                        </span>
                        <span className="w-6 shrink-0 text-end tabular-nums">{count}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <p className="text-sm text-(--souq-muted)">{t("product.noReviews")}</p>
            )}
          </section>
        </div>

        <SouqBuyBar />
      </SouqProductProvider>

      <JsonLd data={souqBreadcrumbJsonLd([...crumbs, { label: view.title, href: null }])} />
      <SouqRail
        title={t("product.moreFromStore", { store: store.name })}
        href={souqStoreHref(locale, store.subdomain)}
        cards={moreFromStore}
        locale={locale}
      />
      <SouqRail
        title={t("product.similar")}
        href={leaf ? souqCategoryHref(locale, leaf.slug) : null}
        cards={similarCards}
        locale={locale}
      />
    </main>
  );
}
