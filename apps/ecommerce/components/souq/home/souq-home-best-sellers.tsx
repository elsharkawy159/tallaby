import Link from "next/link";
import { useTranslations } from "next-intl";
import type { SouqProductCard } from "@workspace/lib/souq/server";
import { SouqProductCardView } from "@/components/souq/souq-product-card";
import { SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import { SouqHomeTabs } from "./souq-home-tabs.client";

export const SOUQ_BEST_SELLERS_SHOWN = 6;

export type SouqBestSellersTab = {
  id: string;
  label: string;
  cards: SouqProductCard[];
  /** The tab's full list (a department sorted by orders), or null. */
  moreHref: string | null;
};

/**
 * «الأكثر طلبًا هذا الشهر»: six cards (the 30-day best-selling sort), with
 * department tabs. Two columns on phones, six in a row on desktop. Tabs with
 * no cards are dropped; with only «الكل» left there is no tab bar.
 */
export function SouqHomeBestSellers({ tabs, locale }: { tabs: SouqBestSellersTab[]; locale: SouqLocale }) {
  const t = useTranslations("souq");
  const shown = tabs.filter((tab) => tab.cards.length > 0);
  if (shown.length === 0) return null;
  return (
    <section aria-labelledby="souq-home-best" className="souq-panel px-3 py-4 md:px-5 md:py-5">
      <SouqHomeTabs
        label={t("header.departments")}
        tabs={shown.map(({ id, label }) => ({ id, label }))}
        title={
          <h2
            id="souq-home-best"
            className="min-w-0 flex-1 text-[17px] leading-[26px] font-bold text-(--souq-ink) md:text-xl md:leading-7"
          >
            {t("home.bestSellers")}
          </h2>
        }
      >
        {shown.map((tab) => (
          <div key={tab.id}>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:gap-3 lg:grid-cols-6">
              {tab.cards.slice(0, SOUQ_BEST_SELLERS_SHOWN).map((card) => (
                <li key={card.id} className="min-w-0">
                  <SouqProductCardView card={card} locale={locale} sizes={SOUQ_IMAGE_SIZES.homeGrid} />
                </li>
              ))}
            </ul>
            {tab.moreHref ? (
              <Link
                href={tab.moreHref}
                className="mt-3 inline-block text-[13px] font-semibold text-(--souq-brand) hover:underline"
              >
                {t("home.bestMore")}
              </Link>
            ) : null}
          </div>
        ))}
      </SouqHomeTabs>
    </section>
  );
}
