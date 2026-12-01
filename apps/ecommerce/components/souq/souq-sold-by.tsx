import Link from "next/link";
import { StarIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { souqStoreHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqImageSrc, SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { SouqImage } from "./souq-image.client";

/**
 * "Sold by <store>": logo, name, the store's rating, its Souq page, and a plain
 * followed "View in store" link to the product on the store's own site
 * (F-118g B4, audit (c)): the link that sends search engines to the real copy.
 */
export function SouqSoldBy({
  store,
  rating,
  locale,
  storeProductHref,
}: {
  store: { name: string; subdomain: string; logoUrl: string | null };
  rating: { average: number; count: number } | null;
  locale: SouqLocale;
  /** The store's product URL with the Souq attribution (lib/souq/souq-store-link.lib.ts). */
  storeProductHref: string;
}) {
  const t = useTranslations("souq");
  const href = souqStoreHref(locale, store.subdomain);
  const logo = souqImageSrc(store.logoUrl, "sellers");
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-background p-3">
      <span className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-background">
        {logo ? (
          <SouqImage image={logo} alt={t("store.logo", { name: store.name })} sizes={SOUQ_IMAGE_SIZES.logo} className="object-contain" />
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
        {/* eslint-disable-next-line react/jsx-no-target-blank -- followed on purpose; noopener without noreferrer: the store sees Souq as the referrer */}
        <a
          href={storeProductHref}
          target="_blank"
          rel="noopener"
          className="inline-flex min-h-6 items-center text-xs font-medium text-primary underline-offset-2 hover:underline"
        >
          {t("product.viewInStore")}
        </a>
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
