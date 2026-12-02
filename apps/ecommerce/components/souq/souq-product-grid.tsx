import type { SouqProductCard } from "@workspace/lib/souq/server";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import { SOUQ_EAGER_CARDS, SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { SouqProductCardView } from "./souq-product-card";

/** 2 columns on phones, 3 / 4 / 5, and 6 from 1440 (proposal §5). The first row is the page's LCP, so it loads eagerly. */
export function SouqProductGrid({ cards, locale }: { cards: SouqProductCard[]; locale: SouqLocale }) {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:gap-3 lg:grid-cols-4 xl:grid-cols-5 min-[1440px]:grid-cols-6">
      {cards.map((card, i) => (
        <li key={card.id} className="min-w-0">
          <SouqProductCardView card={card} locale={locale} sizes={SOUQ_IMAGE_SIZES.grid} eager={i < SOUQ_EAGER_CARDS} />
        </li>
      ))}
    </ul>
  );
}
