import Link from "next/link";
import { useTranslations } from "next-intl";
import type { SouqProductCard } from "@workspace/lib/souq/server";
import { SouqProductCardView } from "@/components/souq/souq-product-card";
import { SouqRailTrack } from "@/components/souq/souq-rail-track.client";
import { SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

/**
 * «عروض اليوم»: the page's one dark block (design proposal §2, §4), deep teal
 * with an amber top edge. No countdown (owner O1): the deals are simply the
 * current ones, so there is no timer to fake.
 */
export function SouqHomeDealsBand({ cards, locale }: { cards: SouqProductCard[]; locale: SouqLocale }) {
  const t = useTranslations("souq");
  if (cards.length === 0) return null;
  return (
    <section
      aria-labelledby="souq-home-deals"
      className="rounded-xl border-t-4 border-(--souq-deal) bg-(--souq-brand-deep) px-3 pt-3 pb-4 text-white md:px-5 md:pt-4.5 md:pb-5"
    >
      <SouqRailTrack
        prevLabel={t("rail.prev")}
        nextLabel={t("rail.next")}
        header={
          <>
            <h2 id="souq-home-deals" className="min-w-0 flex-1 text-[17px] leading-[26px] font-bold md:text-xl md:leading-7">
              {t("home.dealsStrip")}
            </h2>
            <Link href={souqHref(locale, "/deals")} className="shrink-0 text-[13px] font-semibold text-(--souq-deal) hover:underline">
              {t("home.dealsSeeAll")}
            </Link>
          </>
        }
      >
        {cards.map((card) => (
          <li key={card.id} className="w-39 shrink-0 snap-start sm:w-48 lg:w-49">
            <SouqProductCardView card={card} locale={locale} sizes={SOUQ_IMAGE_SIZES.rail} />
          </li>
        ))}
      </SouqRailTrack>
    </section>
  );
}
