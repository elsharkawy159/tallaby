import { taxonomyName } from "@workspace/lib/i18n/taxonomy-name";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { ImageWithFallback } from "@/components/shared/image-with-fallback";
import { storeQueryHref } from "@/components/store-page/store-products";
import type { StorefrontCategory } from "@/lib/storefront.server";
import { CategoryBreadcrumb } from "./category-breadcrumb";
import { CategoryDescription } from "./category-description";
import s from "../storefront.module.css";

/**
 * The page of a category that holds others, at any level (F-95e, owner
 * 2026-12-02; F-125): the ones directly in it as photo tiles, each opening its
 * own page, and a link to every product of the category (the only way to
 * products that sit in it directly), under the categories above it.
 */
export async function SubCategoryGrid({
  category,
  subCategories,
  categories,
  locale,
  basePath = "/",
  storeDefault,
}: {
  category: StorefrontCategory;
  subCategories: StorefrontCategory[];
  /** The store's whole list, for the categories above this one. */
  categories: StorefrontCategory[];
  locale: string;
  /** The catalog's page (the classic home, or /products on builder sites). */
  basePath?: string;
  /** The store's default language, read by a store language other than Arabic and English (F-144a). */
  storeDefault?: string;
}) {
  const [t, tStores] = await Promise.all([getTranslations("storefront"), getTranslations("pages.stores")]);
  const name = (c: StorefrontCategory) => taxonomyName(c, locale, storeDefault) ?? "";
  // On the classic home the catalog sits under the hero, so the page keeps its place.
  const onHome = basePath === "/";
  const Heading = onHome ? "h2" : "h1";

  return (
    <section id="products" className="scroll-mt-20">
      <CategoryBreadcrumb categoryKey={category.key} categories={categories} locale={locale} storeDefault={storeDefault} basePath={basePath} scroll={!onHome} className="mb-3" />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <Heading className={s.sectionTitle}>{name(category)}</Heading>
        <Link
          href={storeQueryHref(basePath, { category: category.key, all: true })}
          scroll={!onHome}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-(--sf-line) bg-(--sf-paper) px-5 text-sm font-medium text-(--sf-ink) transition-colors hover:border-(--sf-brand) hover:text-(--sf-brand) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--sf-brand) motion-reduce:transition-none"
        >
          {t("allInCategory", { category: name(category) })}
          <span className="text-xs text-(--sf-muted) tabular-nums">{category.productCount}</span>
          <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
        </Link>
      </div>
      <CategoryDescription category={category} locale={locale} />
      <nav aria-label={t("subCategoriesLabel")}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
          {subCategories.map((sub) => (
            <li key={sub.key}>
              <Link
                href={storeQueryHref(basePath, { category: sub.key })}
                scroll={!onHome}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-(--sf-line) bg-(--sf-paper) transition-colors hover:border-(--sf-brand) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--sf-brand) motion-reduce:transition-none"
              >
                <span className="relative grid aspect-square w-full place-items-center overflow-hidden bg-(--sf-shelf)">
                  {sub.coverImage ? (
                    <ImageWithFallback
                      src={sub.coverImage}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw"
                      className="object-cover"
                    />
                  ) : (
                    <span aria-hidden className="text-4xl font-bold text-(--sf-brand)">
                      {name(sub).charAt(0)}
                    </span>
                  )}
                </span>
                <span className="flex flex-col gap-1 p-3 md:p-4">
                  <span className="line-clamp-2 text-sm font-semibold text-(--sf-ink) group-hover:text-(--sf-brand) md:text-base">{name(sub)}</span>
                  <span className="text-xs text-(--sf-muted) tabular-nums">{tStores("resultsCount", { count: sub.productCount })}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
