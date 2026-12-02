import Link from "next/link";
import { useTranslations } from "next-intl";
import { souqCategoryLinkTarget, type SouqCategoryNode } from "@workspace/lib/souq";
import { cn } from "@workspace/ui/lib/utils";
import { SouqImage } from "@/components/souq/souq-image.client";
import { souqCategoryName } from "@/lib/souq/souq-departments.lib";
import type { SouqHomePhoto } from "@/lib/souq/souq-home.lib";
import { SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { SELL_ON_TALLABY_URL, souqCategoryHref, souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

const DEPARTMENT_LIST = 10;

/** The three photos' boxes from `lg` (mock: a big one at the end, two overlapping it). */
const SHOT_BOX = [
  "inset-0 lg:inset-auto lg:end-0 lg:top-0 lg:size-[190px]",
  "hidden lg:block lg:end-[200px] lg:top-5 lg:size-[160px]",
  "hidden lg:block lg:end-[110px] lg:top-[118px] lg:size-[170px]",
] as const;

/**
 * The home page's first row (design proposal §4, owner O2: built from data, no
 * banners). From `lg`: the department list, the hero, and two side tiles
 * (today's deals, selling on Souq). On phones only the hero shows (the
 * department circles sit above it). `photos[0]` is the page's LCP photo.
 */
export function SouqHomeHero({
  locale,
  departments,
  photos,
  dealsCount,
  hasDeals,
}: {
  locale: SouqLocale;
  departments: SouqCategoryNode[];
  photos: SouqHomePhoto[];
  /** Rounded count of products on sale ("570+"), or null under 10. */
  dealsCount: string | null;
  hasDeals: boolean;
}) {
  const t = useTranslations("souq.home");
  const dealsHref = souqHref(locale, "/deals");

  return (
    <div className="grid gap-3 lg:grid-cols-[232px_minmax(0,1fr)_260px] lg:gap-4">
      {departments.length > 0 ? (
        <nav aria-labelledby="souq-home-depts" className="souq-panel hidden py-2.5 lg:block">
          <h2 id="souq-home-depts" className="px-4 pt-1 pb-2 text-[13px] font-semibold text-(--souq-muted)">
            {t("departments")}
          </h2>
          <ul>
            {departments.slice(0, DEPARTMENT_LIST).map((node) => (
              <li key={node.id}>
                <Link
                  href={souqCategoryHref(locale, souqCategoryLinkTarget(node).slug)}
                  className="flex items-center gap-2 px-4 py-1.5 text-[13.5px] leading-5 text-(--souq-ink) hover:bg-(--souq-brand-soft) hover:text-(--souq-brand) focus-visible:bg-(--souq-brand-soft) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--souq-brand)"
                >
                  <span className="min-w-0 truncate">{souqCategoryName(node, locale)}</span>
                  <span className="souq-count">{node.totalCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <section
        aria-labelledby="souq-home-hero"
        className="grid grid-cols-[minmax(0,1fr)_108px] items-center gap-3 rounded-xl bg-[linear-gradient(115deg,#145163_0%,#1b6578_55%,#145163_100%)] p-4.5 text-white md:gap-6 md:p-8 lg:col-start-2 lg:min-h-[356px] lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:px-11 lg:py-9"
      >
        <div className="min-w-0">
          <h2
            id="souq-home-hero"
            className="max-w-[19ch] text-[19px] leading-7 font-extrabold md:text-[28px] md:leading-10 lg:text-[34px] lg:leading-[48px]"
          >
            {t("heroTitle")}
          </h2>
          <p className="mt-1 text-[12.5px] leading-5 text-[#cfe3e8] md:mt-2.5 md:text-base md:leading-7">{t("heroLine")}</p>
          {hasDeals ? (
            <Link
              href={dealsHref}
              className="mt-3 inline-flex h-9 items-center rounded-lg bg-(--souq-deal) px-3.5 text-[13px] font-bold text-[#1b1404] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:mt-6 md:h-11 md:px-5.5 md:text-sm"
            >
              {t("heroCta")}
            </Link>
          ) : null}
        </div>
        {photos.length > 0 ? (
          <ul className="relative aspect-square lg:aspect-auto lg:h-[290px]">
            {photos.slice(0, SHOT_BOX.length).map((photo, i) => (
              <li key={photo.key} className={cn("absolute", SHOT_BOX[i])}>
                <Link
                  href={photo.href}
                  className="relative block size-full rounded-[10px] bg-white p-1.5 shadow-[0_12px_30px_rgb(0_0_0/0.22)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--souq-deal) lg:p-2.5"
                >
                  <span className="relative block size-full">
                    <SouqImage
                      image={photo.image}
                      alt={photo.label}
                      sizes={i === 0 ? SOUQ_IMAGE_SIZES.heroMain : SOUQ_IMAGE_SIZES.heroSide}
                      eager={i === 0}
                      className="object-contain"
                    />
                  </span>
                  {photo.discount ? (
                    <span
                      dir="ltr"
                      className="absolute start-1.5 top-1.5 rounded-full bg-(--souq-sale) px-2 text-[11px] leading-[18px] font-bold text-white lg:start-2 lg:top-2"
                    >
                      −{photo.discount}%
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <div className="hidden gap-4 lg:grid lg:grid-rows-2">
        {hasDeals ? (
          <Link
            href={dealsHref}
            className="flex flex-col justify-between rounded-xl bg-[color-mix(in_srgb,var(--souq-deal)_14%,var(--souq-panel))] p-5 text-(--souq-ink) transition-colors hover:bg-[color-mix(in_srgb,var(--souq-deal)_22%,var(--souq-panel))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--souq-brand)"
          >
            <span>
              <span className="block text-[17px] font-bold">{t("dealsStrip")}</span>
              <span className="mt-1 block text-[13px] text-(--souq-muted)">{t("dealsTileLine")}</span>
            </span>
            {dealsCount ? (
              <span className="text-[22px] leading-8 font-extrabold text-(--souq-sale)">
                {/* LRI…PDI keeps "440+" whole inside Arabic (else it reads "+440"). */}
                {t("dealsTileCount", { count: `⁦${dealsCount}⁩` })}
              </span>
            ) : null}
          </Link>
        ) : null}
        <div className="souq-panel flex flex-col justify-between gap-3 p-5">
          <div>
            <h2 className="text-[17px] font-bold text-(--souq-ink)">{t("sellerTitle")}</h2>
            <p className="mt-1 text-[13px] leading-5 text-(--souq-muted)">{t("sellerBody")}</p>
          </div>
          <a
            href={SELL_ON_TALLABY_URL}
            className="inline-flex h-9.5 items-center self-start rounded-lg border border-(--souq-brand) px-4 text-[13px] font-bold text-(--souq-brand) hover:bg-(--souq-brand-soft)"
          >
            {t("sellerCta")}
          </a>
        </div>
      </div>
    </div>
  );
}
