import Link from "next/link";
import { useTranslations } from "next-intl";
import type { SouqStore } from "@workspace/lib/souq/server";
import { SouqImage } from "@/components/souq/souq-image.client";
import { souqImageSrc, SOUQ_IMAGE_SIZES, type SouqImageSrc } from "@/lib/souq/souq-image.lib";
import { souqHref, souqStoreHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

export type SouqHomeStore = { store: SouqStore; thumbs: { key: string; image: SouqImageSrc }[] };

/**
 * «متاجر على سوق طلبي»: the stores with the most listed products, each a card
 * with its cover (banner, else a brand colour), logo, name, product count and
 * three of its product photos. One link per card, to the store's Souq page.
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
        {stores.map(({ store, thumbs }) => {
          const banner = souqImageSrc(store.bannerUrl, "sellers");
          const logo = souqImageSrc(store.logoUrl, "sellers");
          return (
            <li key={store.id} className="w-44 shrink-0 snap-start sm:w-60 lg:w-auto">
              <Link
                href={souqStoreHref(locale, store.subdomain)}
                className="block h-full overflow-hidden rounded-lg border border-(--souq-line) bg-(--souq-panel) transition-colors hover:border-(--souq-brand) focus-visible:border-(--souq-brand) focus-visible:outline-none"
              >
                <span className="relative block h-13 bg-[linear-gradient(120deg,#0d3a47,#1b6578)] md:h-18">
                  {banner ? <SouqImage image={banner} alt="" sizes={SOUQ_IMAGE_SIZES.storeCover} className="object-cover" /> : null}
                </span>
                <span className="-mt-5 flex items-end gap-2 px-2 md:-mt-6.5 md:gap-2.5 md:px-3.5">
                  <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-(--souq-line) bg-white md:size-14">
                    {logo ? (
                      <SouqImage image={logo} alt="" sizes={SOUQ_IMAGE_SIZES.logo} className="object-contain p-1" />
                    ) : (
                      <span aria-hidden className="text-base font-extrabold text-(--souq-brand)">
                        {store.name.trim().charAt(0)}
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 pb-0.5">
                    <bdi className="block truncate text-[13px] leading-5 font-bold text-(--souq-ink) md:text-[15px]">{store.name}</bdi>
                    <span className="block text-xs text-(--souq-muted)">{t("listing.count", { count: store.productCount })}</span>
                  </span>
                </span>
                {thumbs.length > 0 ? (
                  <span className="grid grid-cols-3 gap-1 p-2 md:gap-1.5 md:px-3.5 md:pt-3 md:pb-3.5">
                    {thumbs.map((thumb) => (
                      <span key={thumb.key} className="relative block aspect-square overflow-hidden rounded-md bg-(--souq-stage)">
                        <SouqImage image={thumb.image} alt="" sizes={SOUQ_IMAGE_SIZES.storeThumb} className="object-contain p-1" />
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="block h-2" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
