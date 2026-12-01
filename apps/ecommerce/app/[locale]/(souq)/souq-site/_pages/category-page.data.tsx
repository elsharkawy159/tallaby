import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { findSouqCategory, isThinSouqCategory, parseSouqQuery, souqCategoryLinkTarget, souqDescendantIds } from "@workspace/lib/souq";
import { getSouqCategoryTree, getSouqFacets, getSouqListing } from "@workspace/lib/souq/server";
import { SouqBreadcrumb } from "@/components/souq/souq-breadcrumb";
import { SouqCategoryChips } from "@/components/souq/souq-category-chips";
import { SouqListing } from "@/components/souq/souq-listing";
import { souqCategoryName } from "@/lib/souq/souq-departments.lib";
import { isSouqIndexable } from "@/lib/souq/souq-indexable.server";
import { souqCategoryHref, souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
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
  const name = souqCategoryName(found.node, locale);
  const title = { absolute: souqCategoryTitle(name, found.node.totalCount, locale) };
  // A collapsed category redirects to its child (the page does it); nothing to index here.
  if (souqCollapsedTarget(found.node)) return { title, robots: SOUQ_NOINDEX };
  return {
    title,
    ...souqPageMetadata({
      indexable,
      kind: "listing",
      locale,
      path: categoryPath(found.node.slug),
      query: parseSouqQuery(raw),
      thin: isThinSouqCategory(found.node),
    }),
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
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
      <SouqBreadcrumb items={crumbs} />
      <header className="space-y-1">
        <h1 className="text-2xl font-bold break-words">{name}</h1>
        <p className="text-sm text-muted-foreground">
          {souqCategoryIntro(
            { name, count: node.totalCount, topStores: facets.stores.map((s) => s.name) },
            locale,
          )}
        </p>
      </header>
      {node.children.length > 0 ? (
        <nav aria-label={t("listing.subcategories")}>
          <SouqCategoryChips nodes={node.children} locale={locale} />
        </nav>
      ) : null}
      <SouqListing query={query} listing={listing} facets={facets} basePath={basePath} locale={locale} />
    </main>
  );
}
