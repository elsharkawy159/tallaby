import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { findSouqCategory, isThinSouqCategory, parseSouqQuery, souqCategoryLinkTarget, souqDescendantIds } from "@workspace/lib/souq";
import { getSouqCategoryTree, getSouqFacets, getSouqListing } from "@workspace/lib/souq/server";
import { SouqBreadcrumb } from "@/components/souq/souq-breadcrumb";
import { SouqCategoryChips } from "@/components/souq/souq-category-chips";
import { SouqBidiText } from "@/components/souq/souq-bidi-text";
import { SouqListing } from "@/components/souq/souq-listing";
import { souqCategoryName } from "@/lib/souq/souq-departments.lib";
import { isSouqIndexable } from "@/lib/souq/souq-indexable.server";
import { souqCategoryHref, souqHref, souqProductHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqBreadcrumbJsonLd, souqItemListJsonLd } from "@/lib/souq/souq-jsonld.lib";
import { souqCategoryDescription, souqCategorySeoText, souqShareImage, souqSocialMetadata } from "@/lib/souq/souq-meta.lib";
import { JsonLd } from "@/components/seo/json-ld";
import { SouqSeoText } from "@/components/souq/souq-seo-text";
import { souqCategoryIntro, souqCategoryTitle } from "@/lib/souq/souq-page.lib";
import { SOUQ_NOINDEX, souqCollapsedTarget, souqPageMetadata } from "@/lib/souq/souq-seo.lib";
import { souqRedirectQuery, type SouqRawQuery } from "./souq-page-props";

/**
 * A Souq category page. Two routes render it (lib/souq-routing.ts): the clean
 * URL from `cached/c/[slug]` (ISR, no query) and a filtered, sorted or paged
 * one from `c/[slug]` (dynamic, reads searchParams).
 */

async function pageLocale(): Promise<SouqLocale> {
  return (await getLocale()) === "en" ? "en" : "ar";
}

/** A category of the Souq tree (only categories with listed products), or null. */
async function loadCategory(slug: string) {
  const tree = await getSouqCategoryTree();
  return findSouqCategory(tree, slug);
}

const categoryPath = (slug: string) => `/c/${encodeURIComponent(slug)}`;

export async function souqCategoryMetadata(slug: string, raw: SouqRawQuery): Promise<Metadata> {
  const [found, locale, indexable] = await Promise.all([loadCategory(slug), pageLocale(), isSouqIndexable()]);
  if (!found) return { title: { absolute: (await getTranslations("souq.notFound"))("metaTitle") }, robots: SOUQ_NOINDEX };
  const { node } = found;
  const name = souqCategoryName(node, locale);
  const query = parseSouqQuery(raw);
  const titleText = souqCategoryTitle(name, node.totalCount, locale, query.page);
  const title = { absolute: titleText };
  // A collapsed category redirects to its child (the page does it); nothing to index here.
  if (souqCollapsedTarget(node)) return { title, robots: SOUQ_NOINDEX };
  // The clean first page's reads (cached, the same the clean page makes): its top stores and first photo.
  const base = parseSouqQuery({});
  const scope = { categoryIds: souqDescendantIds(node) };
  const [facets, listing] = await Promise.all([getSouqFacets(base, scope), getSouqListing(base, scope, locale)]);
  const description = souqCategoryDescription(
    { name, count: node.totalCount, topStores: facets.stores.map((s) => s.name) },
    locale,
  );
  const seo = souqPageMetadata({
    indexable,
    kind: "listing",
    locale,
    path: categoryPath(node.slug),
    query,
    thin: isThinSouqCategory(node),
  });
  const image =
    souqShareImage(node.imageUrl, "categories") ??
    listing.items.map((card) => souqShareImage(card.imageKey, "products")).find(Boolean) ??
    null;
  return {
    title,
    description,
    ...seo,
    ...souqSocialMetadata({ locale, url: seo.alternates.canonical, title: titleText, description, image: image && { ...image, alt: name } }),
  };
}

export async function SouqCategoryPageView({ slug, raw }: { slug: string; raw: SouqRawQuery }) {
  const [found, locale] = await Promise.all([loadCategory(slug), pageLocale()]);
  if (!found) notFound();
  const { node, path } = found;
  // No direct products and one shown child: the child's page is this page (audit H5).
  const collapsedTo = souqCollapsedTarget(node);
  if (collapsedTo) permanentRedirect(souqHref(locale, categoryPath(collapsedTo.slug), souqRedirectQuery(raw)));
  const query = parseSouqQuery(raw);
  const scope = { categoryIds: souqDescendantIds(node) };
  const [t, listing, facets] = await Promise.all([
    getTranslations("souq"),
    getSouqListing(query, scope, locale),
    getSouqFacets(query, scope),
  ]);
  // A page past the last one is not a page (no soft 404).
  if (query.page > 1 && query.page > listing.pageCount) notFound();
  const name = souqCategoryName(node, locale);
  const basePath = categoryPath(node.slug);
  const crumbs = [
    { label: t("category.home"), href: souqHref(locale, "/") },
    ...path.map((n, i) => ({
      label: souqCategoryName(n, locale),
      href: i === path.length - 1 ? null : souqCategoryHref(locale, souqCategoryLinkTarget(n).slug),
    })),
  ];

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-3 px-3 py-4 md:space-y-4 md:px-6 md:py-6">
      <SouqBreadcrumb items={crumbs} />
      <section className="souq-panel space-y-4 px-4 py-4 md:px-6 md:py-5">
        <header className="space-y-1">
          <h1 className="text-[22px] leading-[30px] font-bold break-words text-(--souq-ink) md:text-[28px] md:leading-9">{name}</h1>
          <p className="text-sm text-(--souq-muted)">
            <SouqBidiText
              text={souqCategoryIntro(
                { name, count: node.totalCount, topStores: facets.stores.map((s) => s.name) },
                locale,
              )}
            />
          </p>
        </header>
        {node.children.length > 0 ? (
          <nav aria-label={t("listing.subcategories")}>
            <SouqCategoryChips nodes={node.children} locale={locale} />
          </nav>
        ) : null}
      </section>
      <SouqListing query={query} listing={listing} facets={facets} basePath={basePath} locale={locale} scopeName={name} />
      {query.page === 1 ? (
        <SouqSeoText
          {...souqCategorySeoText(
            {
              name,
              count: node.totalCount,
              topStores: facets.stores.map((s) => s.name),
              subcategories: node.children.map((child) => souqCategoryName(child, locale)),
            },
            locale,
          )}
        />
      ) : null}
      <JsonLd
        data={[
          souqBreadcrumbJsonLd(crumbs),
          souqItemListJsonLd(listing.items.map((card) => souqProductHref(locale, card.storeSubdomain, card.slug))),
        ]}
      />
    </main>
  );
}
