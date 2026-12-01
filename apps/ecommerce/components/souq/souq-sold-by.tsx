import Link from "next/link";
import { StarIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { souqStoreHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

/** "Sold by <store>": logo, name, the store's rating, and its Souq page. */
export function SouqSoldBy({
  store,
  rating,
  locale,
}: {
  store: { name: string; subdomain: string; logoUrl: string | null };
  rating: { average: number; count: number } | null;
  locale: SouqLocale;
}) {
  const t = useTranslations("souq");
  const href = souqStoreHref(locale, store.subdomain);
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-background p-3">
      <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-background">
        {store.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- store logos come from many hosts
          <img src={store.logoUrl} alt={t("store.logo", { name: store.name })} className="size-full object-contain" />
        ) : (
          <span className="text-lg font-bold text-primary" aria-hidden>
            {store.name.trim().charAt(0)}
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{t("product.soldBy")}</p>
        <Link href={href} className="line-clamp-1 font-semibold break-words hover:text-primary">
          {store.name}
        </Link>
        {rating ? (
          <p className="flex items-center gap-1 text-xs text-muted-foreground" aria-label={t("product.storeRating", { rating: rating.average.toFixed(1) })}>
            <StarIcon className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
            <span>{rating.average.toFixed(1)}</span>
            <span>({rating.count})</span>
          </p>
        ) : null}
      </div>
      <Link
        href={href}
        className="inline-flex h-9 shrink-0 items-center rounded-lg border border-primary px-3 text-sm font-medium text-primary transition hover:bg-primary hover:text-primary-foreground"
      >
        {t("product.visitStore")}
      </Link>
    </div>
  );
}
