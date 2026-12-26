import { taxonomyName } from "@workspace/lib/i18n/taxonomy-name";
import { getLocale, getTranslations } from "next-intl/server";
import { LayoutGrid } from "lucide-react";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import { ImageWithFallback } from "@/components/shared/image-with-fallback";
import {
  storeQueryHref,
  type StoreQuery,
} from "@/components/store-page/store-products";
import { categoryTrail } from "@/lib/store-site/category-landing.lib";
import { crawlRel } from "@/lib/store-seo/crawl-rel.lib";
import { categoryMoveFilters } from "@/lib/store-site/shop-filters.lib";
import type { StorefrontCategory } from "@/lib/storefront.server";
import { CategoryCarousel } from "./category-carousel.client";
import s from "../storefront.module.css";

/**
 * The seller's categories as round thumbnails, each showing one of the
 * seller's own products from that category (as on the tallaby.com home).
 * Only main categories (F-95): a main category's circle counts the products
 * of everything inside it, stays current while a category at any level below
 * it is open, and opens on its sub-categories (`SubCategoryGrid`).
 */
export async function CategoryCircles({
  categories,
  query,
  basePath = "/",
  storeDefault,
}: {
  categories: StorefrontCategory[];
  query: StoreQuery;
  /** The page the links filter (the classic home, or /products on builder sites). */
  basePath?: string;
  /** The store's default language, read by a store language other than Arabic and English (F-144a). */
  storeDefault?: string;
}) {
  const [t, locale] = await Promise.all([
    getTranslations("storefront"),
    getLocale(),
  ]);
  const mains = categories.filter((c) => !c.parentKey);
  if (mains.length < 2) return null;
  const activeKey = categoryTrail(query.category, categories)[0]?.key;

  const label = (c: StorefrontCategory) => taxonomyName(c, locale, storeDefault) ?? "";
  // Main categories already count their sub-categories' products.
  const total = mains.reduce((sum, c) => sum + c.productCount, 0);
  // A main category opens on its sub-categories (F-95e): a kept sort or filter would list its products instead.
  const href = (category?: StorefrontCategory) =>
    storeQueryHref(basePath, {
      sort: category?.childKeys.length ? undefined : query.sort,
      brand: query.brand,
      filters: category?.childKeys.length ? undefined : categoryMoveFilters(query.filters),
      category: category?.key,
    });

  return (
    <nav aria-label={t("categoriesLabel")}>
      <CategoryCarousel
        dir={locale === "ar" ? "rtl" : "ltr"}
        labels={{
          previous: t("previousCategories"),
          next: t("nextCategories"),
        }}
      >
        <Link
          href={href()}
          rel={crawlRel(href())}
          scroll={false}
          className={s.circleLink}
          aria-current={query.category ? undefined : "true"}
        >
          <span className={s.circle}>
            <span className={s.circleAll}>
              <LayoutGrid className="size-7" aria-hidden />
            </span>
          </span>
          <span className={s.circleName}>{t("allProducts")}</span>
          <span className={s.circleCount}>{total}</span>
        </Link>
        {mains.map((category) => (
          <Link
            key={category.key}
            href={href(category)}
            rel={crawlRel(href(category))}
            scroll={false}
            className={s.circleLink}
            aria-current={activeKey === category.key ? "true" : undefined}
          >
            <span className={s.circle}>
              {category.coverImage ? (
                <ImageWithFallback
                  src={getPublicUrl(category.coverImage, "products")}
                  alt=""
                  fill
                  sizes="100px"
                  className={s.circleImage}
                />
              ) : (
                <span className={s.circleAll}>{label(category).charAt(0)}</span>
              )}
            </span>
            <span className={s.circleName}>{label(category)}</span>
            <span className={s.circleCount}>{category.productCount}</span>
          </Link>
        ))}
      </CategoryCarousel>
    </nav>
  );
}
