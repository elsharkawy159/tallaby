import Link from "next/link";
import { useTranslations } from "next-intl";
import { SouqImage } from "@/components/souq/souq-image.client";
import type { SouqHomePhoto } from "@/lib/souq/souq-home.lib";
import { SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";

export type SouqHomeQuad = { id: string; name: string; href: string; tiles: SouqHomePhoto[] };

/**
 * Quad cards (design proposal §4): a department each, with four photo links to
 * its biggest sub-categories (or its products when it has fewer), and «تسوّق
 * الكل». Two per row on phones, four from `lg`.
 */
export function SouqHomeQuads({ quads }: { quads: SouqHomeQuad[] }) {
  const t = useTranslations("souq.home");
  if (quads.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-2.5 md:gap-4 lg:grid-cols-4">
      {quads.map((quad) => (
        <section key={quad.id} aria-labelledby={`souq-quad-${quad.id}`} className="souq-panel flex flex-col p-3 md:p-4.5">
          <h2 id={`souq-quad-${quad.id}`} className="mb-2 truncate text-sm font-bold text-(--souq-ink) md:mb-3 md:text-[17px]">
            {quad.name}
          </h2>
          <ul className="grid grid-cols-2 gap-1.5 md:gap-2.5">
            {quad.tiles.map((tile) => (
              <li key={tile.key} className="min-w-0">
                <Link href={tile.href} className="group block focus-visible:outline-none">
                  <span className="relative block aspect-square overflow-hidden rounded-md border border-transparent bg-(--souq-stage) transition-colors group-hover:border-(--souq-brand) group-focus-visible:border-(--souq-brand)">
                    <SouqImage image={tile.image} alt="" sizes={SOUQ_IMAGE_SIZES.quad} className="object-contain p-1.5 md:p-2.5" />
                  </span>
                  <span className="mt-1 block truncate text-[10.5px] leading-4 text-(--souq-ink) group-hover:text-(--souq-brand) md:text-xs">
                    {tile.label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href={quad.href}
            aria-describedby={`souq-quad-${quad.id}`}
            className="mt-2.5 self-start text-xs font-semibold text-(--souq-brand) hover:underline md:mt-3 md:text-[13px]"
          >
            {t("quadShopAll")}
          </Link>
        </section>
      ))}
    </div>
  );
}
