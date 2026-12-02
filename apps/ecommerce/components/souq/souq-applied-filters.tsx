import Link from "next/link";
import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { SouqAppliedFilter } from "@/lib/souq/souq-filters.lib";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqAmount } from "@/lib/souq/souq-price.lib";

/** "حتى 200 جنيه", "200 – 500 جنيه", "1,000 جنيه فأكثر" (and the English forms). */
export function useSouqPriceLabel(locale: SouqLocale) {
  const t = useTranslations("souq.filters");
  return (min: number | null, max: number | null): string => {
    if (min !== null && max !== null) return t("priceBetween", { min: souqAmount(min, locale), max: souqAmount(max, locale) });
    if (min !== null) return t("priceFrom", { min: souqAmount(min, locale) });
    return t("priceUpTo", { max: souqAmount(max ?? 0, locale) });
  };
}

/**
 * The applied filters above the grid (design proposal §5): one removable pill
 * per filter (a plain link to the same listing without it, page 1) and
 * "مسح الكل". Nothing when no filter is applied. Scrolls sideways on phones.
 */
export function SouqAppliedFilters({
  filters,
  clearHref,
  locale,
}: {
  filters: SouqAppliedFilter[];
  clearHref: string;
  locale: SouqLocale;
}) {
  const t = useTranslations("souq.filters");
  const tl = useTranslations("souq.listing");
  const priceLabel = useSouqPriceLabel(locale);
  if (filters.length === 0) return null;

  const label = (f: SouqAppliedFilter): React.ReactNode => {
    switch (f.kind) {
      case "store":
        return <bdi>{f.name}</bdi>;
      case "price":
        return priceLabel(f.min, f.max);
      case "rating":
        return t(f.rating === 4 ? "rating4" : "rating3");
      case "sale":
        return t("onSale");
      case "stock":
        return t("inStock");
    }
  };
  const plain = (f: SouqAppliedFilter): string => (f.kind === "store" ? f.name : String(label(f)));

  return (
    <nav aria-label={tl("applied")} className="-mx-3 overflow-x-auto px-3 md:mx-0 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <ul className="flex items-center gap-2 md:flex-wrap">
        {filters.map((f) => (
          <li key={f.key} className="shrink-0">
            <Link
              href={f.href}
              prefetch={false}
              aria-label={t("remove", { label: plain(f) })}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-(--souq-brand)/30 bg-(--souq-brand-soft) ps-3 pe-2 text-[13px] font-medium whitespace-nowrap text-(--souq-brand) transition hover:border-(--souq-brand)"
            >
              <span className="max-w-48 truncate">{label(f)}</span>
              <XIcon className="size-3.5" aria-hidden />
            </Link>
          </li>
        ))}
        <li className="shrink-0">
          <Link
            href={clearHref}
            prefetch={false}
            className="inline-flex h-8 items-center px-2 text-[13px] font-semibold whitespace-nowrap text-(--souq-brand) underline-offset-4 hover:underline"
          >
            {t("clear")}
          </Link>
        </li>
      </ul>
    </nav>
  );
}
