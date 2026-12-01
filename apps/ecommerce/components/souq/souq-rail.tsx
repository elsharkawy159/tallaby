import Link from "next/link";
import { useTranslations } from "next-intl";
import type { SouqProductCard } from "@workspace/lib/souq/server";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import { SOUQ_EAGER_CARDS, SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { SouqProductCardView } from "./souq-product-card";
import { SouqRailTrack } from "./souq-rail-track.client";

/**
 * A titled horizontal row of cards in a white panel, with an optional "see all"
 * link and, on desktop, arrows (design proposal P7). About 2.3 cards show on a
 * 390 px phone and 6 at 1280+.
 * `eager`: this is the page's first rail, so its first cards are the LCP and load eagerly.
 */
export function SouqRail({
  title,
  href,
  cards,
  locale,
  eager = false,
}: {
  title: string;
  href: string | null;
  cards: SouqProductCard[];
  locale: SouqLocale;
  eager?: boolean;
}) {
  const t = useTranslations("souq");
  if (cards.length === 0) return null;
  return (
    <section className="souq-panel px-3 py-4 md:px-5 md:py-5">
      <SouqRailTrack
        prevLabel={t("rail.prev")}
        nextLabel={t("rail.next")}
        header={
          <>
            <h2 className="min-w-0 flex-1 text-[17px] leading-[26px] font-bold text-(--souq-ink) md:text-xl md:leading-7">
              {title}
            </h2>
            {href ? (
              <Link href={href} className="shrink-0 text-[13px] font-semibold text-(--souq-brand) hover:underline">
                {t("listing.seeAll")}
              </Link>
            ) : null}
          </>
        }
      >
        {cards.map((card, i) => (
          <li key={card.id} className="w-39 shrink-0 snap-start sm:w-48 lg:w-49">
            <SouqProductCardView
              card={card}
              locale={locale}
              sizes={SOUQ_IMAGE_SIZES.rail}
              eager={eager && i < SOUQ_EAGER_CARDS}
            />
          </li>
        ))}
      </SouqRailTrack>
    </section>
  );
}
