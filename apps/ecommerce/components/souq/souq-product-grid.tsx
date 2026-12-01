import type { SouqProductCard } from "@workspace/lib/souq/server";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import { SouqProductCardView } from "./souq-product-card";

/** 2 columns on phones, up to 5 on wide screens. */
export function SouqProductGrid({ cards, locale }: { cards: SouqProductCard[]; locale: SouqLocale }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {cards.map((card) => (
        <li key={card.id} className="min-w-0">
          <SouqProductCardView card={card} locale={locale} />
        </li>
      ))}
    </ul>
  );
}
