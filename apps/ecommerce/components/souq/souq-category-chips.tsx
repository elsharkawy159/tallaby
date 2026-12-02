import Link from "next/link";
import type { SouqCategoryNode } from "@workspace/lib/souq";
import { souqCategoryLinkTarget } from "@workspace/lib/souq";
import { SouqImage } from "@/components/souq/souq-image.client";
import { souqCategoryName } from "@/lib/souq/souq-departments.lib";
import { souqCategoryPhoto } from "@/lib/souq/souq-home.lib";
import { SOUQ_IMAGE_SIZES, type SouqImageSrc } from "@/lib/souq/souq-image.lib";
import { souqCategoryHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

export type SouqCircleLink = { id: string; href: string; name: string; count: number; image: SouqImageSrc | null };

/**
 * Categories as small round photos with name and count, one row that scrolls
 * sideways. Photos are lazy: they sit under the title, never the LCP.
 */
export function SouqCircleLinks({ items }: { items: SouqCircleLink[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="souq-rail-track -mx-3 flex snap-x gap-1 overflow-x-auto px-3 pb-1 md:mx-0 md:gap-2 md:px-0">
      {items.map((item) => (
        <li key={item.id} className="w-[76px] shrink-0 snap-start md:w-24">
          <Link
            href={item.href}
            className="group block rounded-lg pt-1 text-center focus-visible:outline-2 focus-visible:outline-(--souq-brand)"
          >
            <span className="relative mx-auto block size-14 overflow-hidden rounded-full border-2 border-transparent bg-(--souq-stage) transition-colors group-hover:border-(--souq-brand) md:size-[72px]">
              <SouqImage image={item.image} alt="" sizes={SOUQ_IMAGE_SIZES.subCircle} className="object-cover" />
            </span>
            <span className="mt-1.5 line-clamp-2 text-[11.5px] leading-4 font-semibold text-(--souq-ink) md:text-[12.5px] md:leading-[18px]">
              {item.name}
            </span>
            <span className="block text-[11px] text-(--souq-muted) tabular-nums">{item.count}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Sub-categories (rolled-up, non-empty) as circles (C3's category image: its
 * own, else its first-added product's). Also the department list of the
 * search page's empty states.
 */
export function SouqCategoryChips({ nodes, locale }: { nodes: SouqCategoryNode[]; locale: SouqLocale }) {
  return (
    <SouqCircleLinks
      items={nodes.map((node) => ({
        id: node.id,
        href: souqCategoryHref(locale, souqCategoryLinkTarget(node).slug),
        name: souqCategoryName(node, locale),
        count: node.totalCount,
        image: souqCategoryPhoto(node),
      }))}
    />
  );
}
