import Link from "next/link";
import { StarIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { SouqProductCard } from "@workspace/lib/souq/server";
import { formatPrice } from "@workspace/lib";
import { souqProductHref, souqStoreHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqImageSrc, SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { SouqImage } from "./souq-image.client";

/**
 * One product on Souq: photo stage, 2-line name, price, rating, store.
 * `sizes` matches the slot (rail or grid); `eager` marks a card of the page's first row (LCP).
 */
export function SouqProductCardView({
  card,
  locale,
  sizes = SOUQ_IMAGE_SIZES.grid,
  eager = false,
}: {
  card: SouqProductCard;
  locale: SouqLocale;
  sizes?: string;
  eager?: boolean;
}) {
  const t = useTranslations("souq");
  const productHref = souqProductHref(locale, card.storeSubdomain, card.slug);
  const hasSale = card.listPrice !== null && card.listPrice > card.price;

  return (
    <article className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border bg-background">
      <div className="relative aspect-square bg-muted/40">
        <SouqImage
          image={souqImageSrc(card.imageKey)}
          alt=""
          sizes={sizes}
          eager={eager}
          className="object-contain p-2 transition group-hover:scale-[1.02]"
        />
        {card.discountPercent !== null && card.discountPercent > 0 ? (
          <span className="absolute start-2 top-2 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
            {t("card.discount", { percent: card.discountPercent })}
          </span>
        ) : null}
        {!card.inStock ? (
          <span className="absolute bottom-2 start-2 rounded-full bg-background/90 px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {t("card.outOfStock")}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <h3 className="line-clamp-2 break-words text-sm font-medium leading-snug">
          <Link href={productHref} className="after:absolute after:inset-0">
            {card.name}
          </Link>
        </h3>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span
            className="font-bold text-primary"
            dangerouslySetInnerHTML={{ __html: formatPrice(card.price, locale, "md") }}
          />
          {hasSale ? (
            <span
              className="text-xs text-muted-foreground line-through"
              dangerouslySetInnerHTML={{ __html: formatPrice(card.listPrice as number, locale, "sm") }}
            />
          ) : null}
        </div>
        {card.rating !== null ? (
          <div
            className="flex items-center gap-1 text-xs text-muted-foreground"
            aria-label={t("card.rating", { rating: card.rating.toFixed(1), count: card.reviewCount })}
          >
            <StarIcon className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
            <span>{card.rating.toFixed(1)}</span>
            <span>({card.reviewCount})</span>
          </div>
        ) : null}
        <Link
          href={souqStoreHref(locale, card.storeSubdomain)}
          className="relative z-10 line-clamp-1 w-fit max-w-full break-words text-xs text-muted-foreground hover:text-foreground"
        >
          {card.storeName}
        </Link>
        <Link
          href={productHref}
          className="relative z-10 mt-auto inline-flex h-9 items-center justify-center rounded-lg border border-primary px-3 text-sm font-medium text-primary transition hover:bg-primary hover:text-primary-foreground"
        >
          {t("card.addToCart")}
        </Link>
      </div>
    </article>
  );
}
