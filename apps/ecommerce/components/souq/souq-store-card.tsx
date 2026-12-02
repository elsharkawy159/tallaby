import Link from "next/link";
import { useTranslations } from "next-intl";
import { SouqImage } from "@/components/souq/souq-image.client";
import { souqImageSrc, SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { souqStoreHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import type { SouqStoreCardData } from "@/lib/souq/souq-stores.lib";

/**
 * A store as a card (home stores row, `/stores`): its cover (banner, else the
 * brand gradient), logo (else its initial), `<bdi>` name, product count and up
 * to three of its product photos. One link, to the store's Souq page.
 */
export function SouqStoreCard({ data: { store, thumbs }, locale }: { data: SouqStoreCardData; locale: SouqLocale }) {
  const t = useTranslations("souq");
  const banner = souqImageSrc(store.bannerUrl, "sellers");
  const logo = souqImageSrc(store.logoUrl, "sellers");
  return (
    <Link
      href={souqStoreHref(locale, store.subdomain)}
      className="block h-full overflow-hidden rounded-lg border border-(--souq-line) bg-(--souq-panel) transition-colors hover:border-(--souq-brand) focus-visible:border-(--souq-brand) focus-visible:outline-none"
    >
      <span className="relative block h-13 bg-[linear-gradient(120deg,#0d3a47,#1b6578)] md:h-18">
        {banner ? <SouqImage image={banner} alt="" sizes={SOUQ_IMAGE_SIZES.storeCover} className="object-cover" /> : null}
      </span>
      <span className="flex items-start gap-2 px-2 md:gap-2.5 md:px-3.5">
        <span className="relative -mt-5 flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-(--souq-line) bg-white md:-mt-6.5 md:size-14">
          {logo ? (
            <SouqImage image={logo} alt="" sizes={SOUQ_IMAGE_SIZES.logo} className="object-contain p-1" />
          ) : (
            <span aria-hidden className="text-base font-extrabold text-(--souq-brand)">
              {store.name.trim().charAt(0)}
            </span>
          )}
        </span>
        <span className="min-w-0 pt-1 md:pt-1.5">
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
  );
}
