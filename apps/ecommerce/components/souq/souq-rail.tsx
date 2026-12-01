import Link from "next/link";
import { useTranslations } from "next-intl";
import type { SouqProductCard } from "@workspace/lib/souq/server";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import { SouqProductCardView } from "./souq-product-card";

/** A titled horizontal row of cards with an optional "see all" link. */
export function SouqRail({
  title,
  href,
  cards,
  locale,
}: {
  title: string;
  href: string | null;
  cards: SouqProductCard[];
  locale: SouqLocale;
}) {
  const t = useTranslations("souq");
  if (cards.length === 0) return null;
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        {href ? (
          <Link href={href} className="shrink-0 text-sm font-medium text-primary hover:underline">
            {t("listing.seeAll")}
          </Link>
        ) : null}
      </div>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
        {cards.map((card) => (
          <li key={card.id} className="w-40 shrink-0 snap-start sm:w-48">
            <SouqProductCardView card={card} locale={locale} />
          </li>
        ))}
      </ul>
    </section>
  );
}
