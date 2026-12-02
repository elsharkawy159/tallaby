import Link from "next/link";
import { useTranslations } from "next-intl";
import { SouqStoreCard } from "@/components/souq/souq-store-card";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import type { SouqStoreCardData } from "@/lib/souq/souq-stores.lib";

export type SouqHomeStore = SouqStoreCardData;

/**
 * «متاجر على سوق طلبي»: the stores with the most listed products, each a
 * store card (`souq-store-card.tsx`) and «عرض كل المتاجر» to `/stores`.
 * Phones swipe the row; four in a row from `lg`.
 */
export function SouqHomeStores({ stores, locale }: { stores: SouqHomeStore[]; locale: SouqLocale }) {
  const t = useTranslations("souq");
  if (stores.length === 0) return null;
  return (
    <section aria-labelledby="souq-home-stores" className="souq-panel px-3 py-4 md:px-5 md:py-5">
      <div className="mb-3 flex items-center gap-3">
        <h2
          id="souq-home-stores"
          className="min-w-0 flex-1 text-[17px] leading-[26px] font-bold text-(--souq-ink) md:text-xl md:leading-7"
        >
          {t("home.stores")}
        </h2>
        <Link href={souqHref(locale, "/stores")} className="shrink-0 text-[13px] font-semibold text-(--souq-brand) hover:underline">
          {t("home.storesAll")}
        </Link>
      </div>
      <ul className="souq-rail-track -mx-3 flex snap-x snap-mandatory scroll-px-3 gap-2.5 overflow-x-auto px-3 md:-mx-5 md:scroll-px-5 md:px-5 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-3 lg:overflow-visible lg:px-0">
        {stores.map((data) => (
          <li key={data.store.id} className="w-44 shrink-0 snap-start sm:w-60 lg:w-auto">
            <SouqStoreCard data={data} locale={locale} />
          </li>
        ))}
      </ul>
    </section>
  );
}
