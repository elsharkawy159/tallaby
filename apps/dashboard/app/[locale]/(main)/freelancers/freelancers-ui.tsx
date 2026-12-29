import { ImageIcon, Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { freelancerImageUrl, freelancerPrice } from "@workspace/lib/freelancers";
import type { FreelancerServiceCard } from "@workspace/lib/freelancers/server";
import { RemoteImage } from "@/components/media/remote-image";
import { SellerCard, Tag } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/* Small pieces the Freelancers pages share (ROADMAP.md F-182). Server-safe. `<bdi>` keeps what a freelancer typed in its own reading order on a page in the other language. */

/** A round photo, or the first letters of the name. */
export function FreelancerPhoto({ name, path, className }: { name: string; path: string | null; className?: string }) {
  const src = freelancerImageUrl(path);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase();
  return (
    <span className={cn("relative grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-(--s-tint) text-[11px] font-bold text-(--s-primary)", className)}>
      {src ? <RemoteImage src={src} alt="" fill sizes="96px" className="object-cover" /> : <span aria-hidden>{initials}</span>}
    </span>
  );
}

/** "4.9 (12 ratings)", or `empty` when nobody rated yet. */
export function ServiceRating({ count, average, empty }: { count: number; average: number | null; empty: string }) {
  const t = useTranslations("freelancers.card");
  if (average === null) return <span className="text-[12.5px] font-semibold text-(--s-subtle)">{empty}</span>;
  return (
    <span className="inline-flex items-center gap-1 text-[12.5px] font-bold text-(--s-text)">
      <Star aria-hidden className="size-3.5 fill-current text-accent" />
      <span className="font-montserrat tabular-nums">{average.toFixed(1)}</span>
      <span className="font-medium text-(--s-subtle)">({t("ratings", { count })})</span>
    </span>
  );
}

/** "From 500 EGP", or that the price is agreed in the chat. */
export function ServicePrice({ priceFrom, currency }: Pick<FreelancerServiceCard, "priceFrom" | "currency">) {
  const t = useTranslations("freelancers.card");
  const locale = useLocale();
  return priceFrom === null ? t("askPrice") : t("from", { price: freelancerPrice(priceFrom, currency, locale) });
}

function ServiceCardView({ card, category }: { card: FreelancerServiceCard; category: string | undefined }) {
  const t = useTranslations("freelancers");
  const cover = freelancerImageUrl(card.coverPath);
  return (
    <SellerCard className="relative flex w-full flex-col overflow-hidden transition-shadow duration-150 hover:shadow-(--s-shadow-hover) has-[a:focus-visible]:border-(--s-primary)">
      <div className="relative grid aspect-[16/10] place-items-center bg-(--s-tint) text-(--s-faint)">
        {cover ? <RemoteImage src={cover} alt="" fill sizes="(max-width: 600px) 100vw, (max-width: 1100px) 50vw, 340px" className="object-cover" /> : <ImageIcon aria-hidden className="size-7" />}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        {category && (
          <div>
            <Tag tone="info">{category}</Tag>
          </div>
        )}
        <Link
          href={`/freelancers/services/${card.id}`}
          className="line-clamp-2 text-(length:--s-fs-sub) font-bold leading-[1.6] text-(--s-ink) no-underline outline-none [overflow-wrap:anywhere] after:absolute after:inset-0"
        >
          <bdi>{card.title}</bdi>
        </Link>
        <div className="flex items-center gap-2">
          <FreelancerPhoto name={card.freelancer.name} path={card.freelancer.photoPath} />
          <span className="min-w-0 truncate text-[13px] text-(--s-muted)">
            <bdi>{card.freelancer.name}</bdi>
          </span>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-(--s-line-soft) pt-2.5">
          <ServiceRating count={card.ratingCount} average={card.ratingAverage} empty={t("card.new")} />
          <span className="text-[13px] font-bold text-(--s-ink)">
            <ServicePrice priceFrom={card.priceFrom} currency={card.currency} />
          </span>
        </div>
      </div>
    </SellerCard>
  );
}

/** `categories` are the names by key (`talentCategoryNames`). */
export function ServiceGrid({ cards, categories }: { cards: FreelancerServiceCard[]; categories: Record<string, string> }) {
  return (
    <ul className="grid grid-cols-3 gap-3.5 max-[1100px]:grid-cols-2 max-[600px]:grid-cols-1">
      {cards.map((card) => (
        <li key={card.id} className="flex min-w-0">
          <ServiceCardView card={card} category={categories[card.category]} />
        </li>
      ))}
    </ul>
  );
}
