import Link from "next/link";
import { ShoppingCartIcon, StarIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { SouqProductCard } from "@workspace/lib/souq/server";
import { cn } from "@workspace/ui/lib/utils";
import { souqOrderCountFloor } from "@/lib/souq/souq-card.lib";
import { souqHandoffHref } from "@/lib/souq/souq-handoff.lib";
import { souqProductHref, souqStoreHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqImageSrc, SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { souqAmount, souqPriceText } from "@/lib/souq/souq-price.lib";
import { SouqImage } from "./souq-image.client";
import { SouqPrice } from "./souq-price";

/**
 * One product on Souq (design proposal §6): photo stage with the red discount
 * badge and a small round add button, 2-line name, rating, black price with
 * the old one struck, «وفّر …», "+N orders this month" (≥ 10, rounded down),
 * and «يباع من <store>» linking to the store's Souq page.
 * The add button hands the product to the store's cart (spec §7, F-118e,
 * `/go` in a new tab) when there is nothing to choose (`card.quickAdd`), else
 * opens the Souq product page. `sizes` matches the slot (rail or grid);
 * `eager` marks a card of the page's first row (LCP).
 */
const addButtonClass =
  "absolute end-1.5 bottom-1.5 z-10 inline-flex size-9 items-center justify-center rounded-full border border-(--souq-line) bg-(--souq-panel) text-(--souq-brand) shadow-sm transition hover:border-(--souq-brand) hover:bg-(--souq-brand) hover:text-white focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--souq-brand) md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100";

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
  const t = useTranslations("souq.card");
  const tPrice = useTranslations("souq.price");
  const productHref = souqProductHref(locale, card.storeSubdomain, card.slug);
  const hasSale = card.listPrice !== null && card.listPrice > card.price;
  const orders = souqOrderCountFloor(card.orderCount30d);

  return (
    <article className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-(--souq-line) bg-(--souq-panel) text-(--souq-ink) transition-colors focus-within:border-(--souq-brand) hover:border-(--souq-brand)">
      <div className="relative m-1.5 aspect-square overflow-hidden rounded-md bg-(--souq-stage)">
        <SouqImage
          image={souqImageSrc(card.imageKey)}
          alt=""
          sizes={sizes}
          eager={eager}
          className={cn("object-contain p-3", !card.inStock && "opacity-60 grayscale")}
        />
        {card.discountPercent !== null && card.discountPercent > 0 ? (
          <span
            dir="ltr"
            className="absolute start-1.5 top-1.5 rounded-full bg-(--souq-sale) px-2 text-[11px] leading-[18px] font-bold text-white"
          >
            {t("discount", { percent: card.discountPercent })}
          </span>
        ) : null}
        {card.inStock ? (
          card.quickAdd ? (
            // Nothing to choose: straight to the store's cart (F-118e handoff), in a new tab.
            // eslint-disable-next-line react/jsx-no-target-blank -- noopener without noreferrer: the store sees Souq as the referrer
            <a
              href={souqHandoffHref(locale, { subdomain: card.storeSubdomain, slug: card.slug, variantId: null, quantity: 1, buyNow: false })}
              target="_blank"
              rel="nofollow noopener"
              aria-label={t("addAria", { name: card.name })}
              className={addButtonClass}
            >
              <ShoppingCartIcon aria-hidden className="size-[18px]" />
            </a>
          ) : (
            // A variant, customer requirement or other choice: picked on the Souq product page.
            <Link href={productHref} aria-label={t("addAria", { name: card.name })} className={addButtonClass}>
              <ShoppingCartIcon aria-hidden className="size-[18px]" />
            </Link>
          )
        ) : (
          <span className="absolute start-1.5 bottom-1.5 rounded-full bg-(--souq-panel)/90 px-2 py-0.5 text-xs font-medium text-(--souq-muted)">
            {t("outOfStock")}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 px-2 pt-1 pb-2.5 md:px-3 md:pb-3">
        <h3 className="line-clamp-2 h-9 text-[12.5px] leading-[18px] font-normal break-words md:h-10 md:text-[13.5px] md:leading-5">
          <Link
            href={productHref}
            // An Arabic name on an English page (or the reverse) gets its own direction; the line keeps the page's alignment.
            dir="auto"
            className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-lg focus-visible:after:outline-2 focus-visible:after:outline-(--souq-brand)"
          >
            {card.name}
          </Link>
        </h3>
        {card.rating !== null ? (
          <p
            className="flex items-center gap-1 text-xs text-(--souq-muted)"
            // A label on a plain <p> is not allowed (axe aria-prohibited-attr); the stars read as one image.
            role="img"
            aria-label={t("rating", { rating: card.rating.toFixed(1), count: card.reviewCount })}
          >
            <StarIcon className="size-3.5 fill-(--souq-star) text-(--souq-star)" aria-hidden />
            <span aria-hidden>{card.rating.toFixed(1)}</span>
            <span aria-hidden>({card.reviewCount})</span>
          </p>
        ) : null}
        <p className="flex flex-wrap items-baseline gap-x-2">
          <SouqPrice value={card.price} locale={locale} className="text-[15px] leading-[22px] font-extrabold md:text-[17px]" />
          {hasSale ? (
            <del className="text-xs text-(--souq-muted)">
              <span className="sr-only">{tPrice("was", { price: souqPriceText(card.listPrice as number, locale) })}</span>
              <span aria-hidden>{souqAmount(card.listPrice as number, locale)}</span>
            </del>
          ) : null}
        </p>
        {hasSale ? (
          <p className="text-xs font-semibold text-(--souq-sale)">
            {t("save", { amount: souqPriceText((card.listPrice as number) - card.price, locale) })}
          </p>
        ) : null}
        {orders !== null ? (
          <p className="w-fit rounded bg-(--souq-chip) px-1.5 text-[11.5px] leading-[18px] text-(--souq-ink)/80">
            {t("orders", { count: orders, n: orders.toLocaleString("en-US") })}
          </p>
        ) : null}
        <p className="mt-auto truncate pt-1 text-xs text-(--souq-muted)">
          {t.rich("soldBy", {
            name: card.storeName,
            store: (chunks) => (
              <Link
                href={souqStoreHref(locale, card.storeSubdomain)}
                className="relative z-10 font-semibold text-(--souq-brand) hover:underline"
              >
                <bdi>{chunks}</bdi>
              </Link>
            ),
          })}
        </p>
      </div>
    </article>
  );
}
