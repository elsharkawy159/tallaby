import Link from "next/link";
import type { SouqCategoryNode } from "@workspace/lib/souq";
import { souqCategoryLinkTarget } from "@workspace/lib/souq";
import { SouqImage } from "@/components/souq/souq-image.client";
import { souqCategoryName } from "@/lib/souq/souq-departments.lib";
import { souqCategoryPhoto } from "@/lib/souq/souq-home.lib";
import { SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { souqCategoryHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

/**
 * Sub-categories (rolled-up, non-empty) as small round photos (C3's category
 * image: its own, else its first-added product's) with name and count, one
 * row that scrolls sideways. Also the department list of the search page's
 * empty states. Photos are lazy: they sit under the title, never the LCP.
 */
export function SouqCategoryChips({ nodes, locale }: { nodes: SouqCategoryNode[]; locale: SouqLocale }) {
  if (nodes.length === 0) return null;
  return (
    <ul className="souq-rail-track -mx-3 flex snap-x gap-1 overflow-x-auto px-3 pb-1 md:mx-0 md:gap-2 md:px-0">
      {nodes.map((node) => (
        <li key={node.id} className="w-[76px] shrink-0 snap-start md:w-24">
          <Link
            href={souqCategoryHref(locale, souqCategoryLinkTarget(node).slug)}
            className="group block rounded-lg pt-1 text-center focus-visible:outline-2 focus-visible:outline-(--souq-brand)"
          >
            <span className="relative mx-auto block size-14 overflow-hidden rounded-full border-2 border-transparent bg-(--souq-stage) transition-colors group-hover:border-(--souq-brand) md:size-[72px]">
              <SouqImage image={souqCategoryPhoto(node)} alt="" sizes={SOUQ_IMAGE_SIZES.subCircle} className="object-cover" />
            </span>
            <span className="mt-1.5 line-clamp-2 text-[11.5px] leading-4 font-semibold text-(--souq-ink) md:text-[12.5px] md:leading-[18px]">
              {souqCategoryName(node, locale)}
            </span>
            <span className="block text-[11px] text-(--souq-muted) tabular-nums">{node.totalCount}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
