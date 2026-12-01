import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StarIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { parseSouqQuery, souqCategoryLinkTarget, type SouqCategoryNode } from "@workspace/lib/souq";
import { getSouqCategoryTree, getSouqListing, getSouqProductRef } from "@workspace/lib/souq/server";
import { getProductBySlug } from "@/actions/products";
import type { Product } from "@/components/product-page/product-page.types";
import { SouqBreadcrumb } from "@/components/souq/souq-breadcrumb";
import { SouqProductBuy } from "@/components/souq/souq-product-buy.client";
import { SouqProductGallery } from "@/components/souq/souq-product-gallery.client";
import { SouqRail } from "@/components/souq/souq-rail";
import { SouqSoldBy } from "@/components/souq/souq-sold-by";
import { splitBulletPoint } from "@/lib/bullet-points";
import { souqCategoryName } from "@/lib/souq/souq-departments.lib";
import {
  souqCategoryHref,
  souqHref,
  souqStoreHref,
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

type Props = { params: Promise<{ subdomain: string; slug: string }> };

const RAIL_SIZE = 12;

// The page reads no request data, so it is ISR: rendered on the first visit and
// refreshed every 300 s, like the catalog cache it reads (audit M2).
export const revalidate = 300;

export function generateStaticParams() {
  return [];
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

export default async function SouqProductPage({ params }: Props) {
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

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-8 px-3 py-6 md:px-6">
      <SouqBreadcrumb items={crumbs} />

      <div className="souq-panel grid gap-6 p-4 md:grid-cols-2 md:p-6 lg:gap-10">
        <SouqProductGallery images={view.images} name={view.title} />
        <div className="min-w-0 space-y-5">
          <h1 className="text-xl font-bold break-words md:text-2xl">{view.title}</h1>
          {view.rating ? (
            <a href="#ratings" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <StarIcon className="size-4 fill-amber-400 text-amber-400" aria-hidden />
              <span>{t("product.ratingOutOf", { rating: view.rating.average.toFixed(1) })}</span>
              <span>· {t("product.reviewCount", { count: view.rating.count })}</span>
            </a>
          ) : null}
          <SouqProductBuy
            options={view.options}
            defaultOptionIndex={view.defaultOptionIndex}
            minQuantity={view.minQuantity}
            storeHref={storeHref}
            storeName={store.name}
            locale={locale}
          />
          <SouqSoldBy store={store} rating={sellerRating} locale={locale} storeProductHref={storeHref} />
        </div>
      </div>

      {view.descriptionHtml || view.bulletPoints.length > 0 ? (
        <div className="souq-panel grid gap-6 p-4 md:grid-cols-2 md:p-6">
          {view.descriptionHtml ? (
            <section className="space-y-2">
              <h2 className="text-lg font-bold">{t("product.description")}</h2>
              <div
                className="rich-text-content text-sm leading-relaxed break-words text-muted-foreground"
                // Sanitised by the store's product read (`describe` in lib/product-translations).
                dangerouslySetInnerHTML={{ __html: view.descriptionHtml }}
              />
            </section>
          ) : null}
          {view.bulletPoints.length > 0 ? (
            <section className="space-y-2">
              <h2 className="text-lg font-bold">{t("product.details")}</h2>
              <ul className="overflow-hidden rounded-xl border text-sm">
                {view.bulletPoints.map((point, i) => {
                  const parts = splitBulletPoint(point);
                  return (
                    <li key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-3.5 py-2.5 odd:bg-muted/40">
                      {parts ? (
                        <>
                          <span className="text-muted-foreground">{parts.label}</span>
                          <span className="font-medium break-words">{parts.value}</span>
                        </>
                      ) : (
                        <span className="col-span-2 break-words">{point}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}

      <section id="ratings" className="souq-panel space-y-3 p-4 md:p-6">
        <h2 className="text-lg font-bold">{t("product.reviews")}</h2>
        {view.rating ? (
          <div className="flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center">
            <div className="shrink-0 text-center sm:w-36">
              <p className="text-3xl font-bold">{view.rating.average.toFixed(1)}</p>
              <p className="text-xs text-muted-foreground">{t("product.reviewCount", { count: view.rating.count })}</p>
            </div>
            <ul className="flex-1 space-y-1.5">
              {view.rating.stars.map((count, i) => {
                const stars = 5 - i;
                const total = view.rating!.stars.reduce((a, b) => a + b, 0);
                return (
                  <li key={stars} className="flex items-center gap-2 text-xs" aria-label={`${t("product.starsRow", { stars })}: ${count}`}>
                    <span className="w-14 shrink-0 text-muted-foreground">{t("product.starsRow", { stars })}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full rounded-full bg-amber-400" style={{ width: `${total > 0 ? (count / total) * 100 : 0}%` }} />
                    </span>
                    <span className="w-6 shrink-0 text-end tabular-nums">{count}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("product.noReviews")}</p>
        )}
      </section>

      <JsonLd
        data={souqBreadcrumbJsonLd([...crumbs, { label: view.title, href: null }])}
      />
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
