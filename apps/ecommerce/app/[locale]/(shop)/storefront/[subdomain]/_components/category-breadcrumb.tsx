import { taxonomyName } from "@workspace/lib/i18n/taxonomy-name";
import { getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import { storeQueryHref } from "@/components/store-page/store-products";
import { categoryTrail } from "@/lib/store-site/category-landing.lib";
import type { StorefrontCategory } from "@/lib/storefront.server";

/**
 * The categories above the open one, from the main one down, each opening its
 * own page (F-125). Nothing for a main category, or with no category open.
 */
export async function CategoryBreadcrumb({
  categoryKey,
  categories,
  locale,
  basePath,
  scroll,
  className,
  storeDefault,
}: {
  categoryKey: string | undefined;
  categories: StorefrontCategory[];
  locale: string;
  /** The store's default language, read by a store language other than Arabic and English (F-144a). */
  storeDefault?: string;
  /** The catalog's page (the classic home, or /products on builder sites). */
  basePath: string;
  /** Off on the classic home, where the catalog sits under the hero. */
  scroll?: boolean;
  className?: string;
}) {
  const above = categoryTrail(categoryKey, categories).slice(0, -1);
  if (!above.length) return null;
  const t = await getTranslations("storefront");

  return (
    <nav aria-label={t("categoryPathLabel")} className={cn("text-sm text-(--sf-muted)", className)}>
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {above.map((category) => (
          <li key={category.key} className="flex min-w-0 max-w-full items-center gap-1.5">
            <Link
              href={storeQueryHref(basePath, { category: category.key })}
              scroll={scroll}
              className="truncate rounded-sm transition-colors hover:text-(--sf-brand) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--sf-brand) motion-reduce:transition-none"
            >
              {taxonomyName(category, locale, storeDefault)}
            </Link>
            <ChevronRight className="size-3.5 shrink-0 opacity-60 rtl:rotate-180" aria-hidden />
          </li>
        ))}
      </ol>
    </nav>
  );
}
