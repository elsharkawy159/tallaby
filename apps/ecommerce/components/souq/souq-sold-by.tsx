import Link from "next/link";
import { StarIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { souqStoreHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqImageSrc, SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { SouqImage } from "./souq-image.client";

/**
 * The sold-by card in the buy box (design proposal §7): logo, the store's
 * name (its Souq page), how many of its products are on Souq, its rating,
 * and two followed links to the store's own site with the Souq attribution
 * (F-118g B4, audit (c)): "Visit store" (its home) and "View in store" (this
 * product, the link that sends search engines to the real copy).
 */
export function SouqSoldBy({
  store,
  rating,
  locale,
  storeHomeHref,
  storeProductHref,
}: {
  store: { name: string; subdomain: string; logoUrl: string | null; productCount: number };
  rating: { average: number; count: number } | null;
  locale: SouqLocale;
  /** The store's home with the Souq attribution (lib/souq/souq-store-link.lib.ts). */
  storeHomeHref: string;
  /** The store's product URL with the Souq attribution. */
  storeProductHref: string;
}) {
  const t = useTranslations("souq");
  const href = souqStoreHref(locale, store.subdomain);
  const logo = souqImageSrc(store.logoUrl, "sellers");
  return (
    <div data-souq-sold-by className="space-y-3 rounded-xl border border-(--souq-line) bg-(--souq-panel) p-3.5">
      <div className="flex items-center gap-3">
        <span className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-(--souq-line) bg-(--souq-panel)">
          {logo ? (
            <SouqImage image={logo} alt={t("store.logo", { name: store.name })} sizes={SOUQ_IMAGE_SIZES.logo} className="object-contain" />
          ) : (
            <span className="text-lg font-bold text-(--souq-brand)" aria-hidden>
              {store.name.trim().charAt(0)}
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-(--souq-muted)">{t("product.soldBy")}</p>
          <Link href={href} dir="auto" className="line-clamp-1 font-bold break-words text-(--souq-ink) hover:text-(--souq-brand)">
            {store.name}
          </Link>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-(--souq-muted)">
            {store.productCount > 0 ? <span>{t("product.storeProducts", { count: store.productCount })}</span> : null}
            {rating ? (
              <span className="inline-flex items-center gap-1" role="img" aria-label={t("product.storeRating", { rating: rating.average.toFixed(1) })}>
                <StarIcon className="size-3.5 fill-(--souq-star) text-(--souq-star)" aria-hidden />
                <span aria-hidden>
                  {rating.average.toFixed(1)} ({rating.count})
                </span>
              </span>
            ) : null}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {/* eslint-disable-next-line react/jsx-no-target-blank -- followed on purpose; noopener without noreferrer: the store sees Souq as the referrer */}
        <a
          href={storeHomeHref}
          target="_blank"
          rel="noopener"
          className="inline-flex h-10 items-center rounded-lg border border-(--souq-brand) px-4 text-sm font-semibold text-(--souq-brand) transition hover:bg-(--souq-brand-soft)"
        >
          {t("store.visit")}
        </a>
        {/* eslint-disable-next-line react/jsx-no-target-blank -- followed on purpose; noopener without noreferrer: the store sees Souq as the referrer */}
        <a
          href={storeProductHref}
          target="_blank"
          rel="noopener"
          className="inline-flex min-h-10 items-center text-sm font-medium text-(--souq-brand) underline-offset-2 hover:underline"
        >
          {t("product.viewInStore")}
        </a>
      </div>
    </div>
  );
}
