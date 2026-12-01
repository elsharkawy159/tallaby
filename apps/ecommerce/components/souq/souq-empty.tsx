import Link from "next/link";
import { useTranslations } from "next-intl";

/** Shown when a listing has no products (or the page is past the last one). */
export function SouqEmpty({ clearHref }: { clearHref?: string | null }) {
  const t = useTranslations("souq.listing");
  return (
    <div className="rounded-xl border border-dashed px-4 py-12 text-center">
      <p className="font-semibold">{t("emptyTitle")}</p>
      <p className="mt-1 text-sm text-muted-foreground">{t("emptyHint")}</p>
      {clearHref ? (
        <Link href={clearHref} className="mt-4 inline-block text-sm font-medium text-primary hover:underline">
          {t("clearFilters")}
        </Link>
      ) : null}
    </div>
  );
}
