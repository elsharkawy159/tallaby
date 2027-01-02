import type { CSSProperties } from "react";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { REFERRAL_RATE_PERCENT } from "@workspace/lib/referrals";
import { cn } from "@workspace/ui/lib/utils";
import { PageLink } from "@/components/marketing/site/page-link";
import { ecosystemHref, ecosystemProducts, type EcosystemProduct } from "@/lib/marketing/ecosystem.lib";

const isDark = (product: EcosystemProduct) => "dark" in product;

/** One coloured card per Tallaby product; the whole card is the link. */
export async function EcosystemCards({ payLive }: { payLive: boolean }) {
  const [t, locale] = await Promise.all([getTranslations("ecosystem.products"), getLocale()]);
  return (
    <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 min-[641px]:gap-4 min-[861px]:grid-cols-5">
      {ecosystemProducts(payLive).map((product) => (
        <li key={product.id} className="min-w-0">
          <PageLink
            href={ecosystemHref(product.id, locale)}
            style={{ backgroundColor: product.bg, color: product.ink } as CSSProperties}
            className="flex h-full min-h-[200px] flex-col rounded-card-lg p-4 transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:no-underline hover:shadow-raise focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink-brand motion-reduce:transition-none motion-reduce:hover:translate-y-0 min-[641px]:min-h-[236px] min-[1081px]:p-6"
          >
            <span className={cn("mb-4 grid size-14 flex-none place-items-center rounded-2xl", isDark(product) ? "bg-white/90" : "bg-white/55")}>
              <Image src={`/marketing/ecosystem/${product.id}.webp`} alt="" width={44} height={44} unoptimized loading="lazy" className="size-11 object-contain" />
            </span>
            <h3 className="text-[16px] leading-snug font-bold text-balance min-[1081px]:text-[18px]">{t(`${product.id}.name`)}</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-pretty min-[1081px]:text-sm">{t(`${product.id}.body`, { rate: REFERRAL_RATE_PERCENT })}</p>
          </PageLink>
        </li>
      ))}
    </ul>
  );
}

/** A product's name in its card's colours. */
export function EcosystemChip({ product, name }: { product: EcosystemProduct; name: string }) {
  return (
    <span style={{ backgroundColor: product.bg, color: product.ink }} className="inline-flex rounded-full px-3 py-1 text-[13px] font-bold">
      {name}
    </span>
  );
}
