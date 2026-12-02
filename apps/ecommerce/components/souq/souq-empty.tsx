import Link from "next/link";
import { SearchXIcon } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * Shown when a listing has no products (or the page is past the last one).
 * With filters applied it says so and offers to clear them (search and sort stay).
 */
export function SouqEmpty({ clearHref }: { clearHref?: string | null }) {
  const t = useTranslations("souq.listing");
  return (
    <div className="souq-panel flex flex-col items-center px-4 py-12 text-center">
      <span className="mb-3 flex size-12 items-center justify-center rounded-full bg-(--souq-brand-soft) text-(--souq-brand)">
        <SearchXIcon className="size-6" aria-hidden />
      </span>
      <p className="font-bold text-(--souq-ink)">{t(clearHref ? "emptyFilteredTitle" : "emptyTitle")}</p>
      <p className="mt-1 max-w-sm text-sm text-(--souq-muted)">{t(clearHref ? "emptyFilteredHint" : "emptyHint")}</p>
      {clearHref ? (
        <Link
          href={clearHref}
          prefetch={false}
          className="mt-5 inline-flex h-10 items-center rounded-lg bg-(--souq-brand) px-5 text-sm font-semibold text-white transition hover:opacity-90"
        >
          {t("clearFilters")}
        </Link>
      ) : null}
    </div>
  );
}
