import Link from "next/link";
import { useTranslations } from "next-intl";
import { souqCategoryLinkTarget, type SouqCategoryNode } from "@workspace/lib/souq";
import { SouqImage } from "@/components/souq/souq-image.client";
import { SouqRailTrack } from "@/components/souq/souq-rail-track.client";
import { souqCategoryName } from "@/lib/souq/souq-departments.lib";
import { souqCategoryPhoto } from "@/lib/souq/souq-home.lib";
import { SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { souqCategoryHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

/**
 * «تسوّق حسب القسم»: every department as a round photo (its own image, else
 * its first-added product's) with its name and product count, one scrolling
 * row with arrows on desktop. On phones it is the first section of the page.
 */
export function SouqHomeCircles({
  departments,
  locale,
  className,
}: {
  departments: SouqCategoryNode[];
  locale: SouqLocale;
  className?: string;
}) {
  const t = useTranslations("souq");
  if (departments.length === 0) return null;
  return (
    <section aria-labelledby="souq-home-circles" className={`souq-panel px-3 py-3.5 md:px-5 md:py-5 ${className ?? ""}`}>
      <SouqRailTrack
        prevLabel={t("rail.prev")}
        nextLabel={t("rail.next")}
        header={
          <h2
            id="souq-home-circles"
            className="min-w-0 flex-1 text-[17px] leading-[26px] font-bold text-(--souq-ink) md:text-xl md:leading-7"
          >
            {t("home.departments")}
          </h2>
        }
      >
        {departments.map((node) => {
          const name = souqCategoryName(node, locale);
          return (
            <li key={node.id} className="w-17 shrink-0 snap-start md:w-[112px]">
              <Link
                href={souqCategoryHref(locale, souqCategoryLinkTarget(node).slug)}
                className="group block text-center focus-visible:outline-none"
              >
                <span className="relative mx-auto block size-16 overflow-hidden rounded-full border-2 border-transparent bg-(--souq-stage) transition-colors group-hover:border-(--souq-brand) group-focus-visible:border-(--souq-brand) md:size-[104px]">
                  <SouqImage image={souqCategoryPhoto(node)} alt="" sizes={SOUQ_IMAGE_SIZES.circle} className="object-cover" />
                </span>
                <span className="mt-1.5 line-clamp-2 text-[11px] leading-[15px] font-semibold text-(--souq-ink) md:mt-2 md:text-[13px] md:leading-[18px]">
                  {name}
                </span>
                <span className="block text-[11px] text-(--souq-muted) tabular-nums">{node.totalCount}</span>
              </Link>
            </li>
          );
        })}
      </SouqRailTrack>
    </section>
  );
}
