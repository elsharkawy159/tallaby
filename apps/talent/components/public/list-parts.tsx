import { Search, SearchX } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { freelancerImageUrl, freelancerPrice, serviceSlug } from "@workspace/lib/freelancers";
import type { FreelancerServiceCard } from "@workspace/lib/freelancers/server";
import { cn } from "@workspace/ui/lib/utils";
import { ServiceCard } from "@/components/service-card";
import { Button, Card, EmptyState } from "@/components/ui";
import { fieldClass } from "@/components/ui/fields";
import { Link } from "@/i18n/navigation";
import { localePath, resolveLocale } from "@/i18n/routing";
import { listHref, type ListFilters } from "@/lib/public/public.lib";

/* What the public lists share. Links and a plain form, so they work before any script runs. */

export function ListHeading({ title, description }: { title: string; description: string }) {
  return (
    <header>
      <h1 className="text-[clamp(26px,3.4vw,38px)] leading-[1.35] font-bold text-balance text-(--s-ink)">{title}</h1>
      <p className="mt-1.5 max-w-[620px] text-[15px] leading-[1.8] text-pretty text-(--s-muted)">{description}</p>
    </header>
  );
}

export function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] px-4 text-[13px] font-semibold whitespace-nowrap transition-colors duration-150",
        active ? "border-(--s-primary) bg-primary-soft text-primary-ink" : "border-(--s-field) bg-(--s-surface) text-(--s-body) hover:border-(--s-outline-hover)",
      )}
    >
      {children}
    </Link>
  );
}

/** Search and order. `path` is the list; the category stays when it is part of the filters. */
export async function ListTools({ path, filters, placeholder }: { path: string; filters: ListFilters; placeholder: string }) {
  const [t, locale] = await Promise.all([getTranslations("public.list"), getLocale()]);
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <form role="search" action={localePath(path, resolveLocale(locale))} className="flex min-w-0 flex-1 basis-72 gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{placeholder}</span>
          <Search aria-hidden className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-(--s-subtle)" />
          <input type="search" name="q" defaultValue={filters.q} maxLength={100} placeholder={placeholder} className={cn(fieldClass, "ps-10")} />
        </label>
        {filters.category && <input type="hidden" name="category" value={filters.category} />}
        {filters.sort === "new" && <input type="hidden" name="sort" value="new" />}
        <Button type="submit" variant="solid">
          {t("search")}
        </Button>
      </form>
      <div role="group" aria-label={t("sort")} className="flex gap-1.5">
        {(["top", "new"] as const).map((sort) => (
          <Chip key={sort} href={listHref(path, { ...filters, sort, page: 1 })} active={filters.sort === sort}>
            {t(sort)}
          </Chip>
        ))}
      </div>
    </div>
  );
}

export function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2 max-[720px]:-mx-[clamp(18px,4vw,40px)] max-[720px]:flex-nowrap max-[720px]:overflow-x-auto max-[720px]:px-[clamp(18px,4vw,40px)] max-[720px]:[scrollbar-width:none]">
      {children}
    </nav>
  );
}

export async function LoadMore({ href }: { href: string }) {
  const t = await getTranslations("public.list");
  return (
    <div className="flex justify-center">
      <Button asChild variant="outline">
        <Link href={href} scroll={false}>
          {t("more")}
        </Link>
      </Button>
    </div>
  );
}

/** Nothing found, or nothing there yet: then freelancers are invited. */
export async function NothingHere({ filtered, clear }: { filtered: boolean; clear: string }) {
  const t = await getTranslations("public.list");
  return (
    <Card>
      <EmptyState
        icon={SearchX}
        title={t(filtered ? "noneTitle" : "emptyTitle")}
        description={t(filtered ? "noneBody" : "emptyBody")}
        action={
          <Button asChild variant="outline">
            <Link href={filtered ? clear : "/join"}>{t(filtered ? "clear" : "join")}</Link>
          </Button>
        }
      />
    </Card>
  );
}

export async function ServiceGrid({ cards, names }: { cards: FreelancerServiceCard[]; /** Category names by key. */ names: Record<string, string> }) {
  const [t, tServices, locale] = await Promise.all([getTranslations("public"), getTranslations("services"), getLocale()]);
  return (
    <ul className="grid grid-cols-3 gap-4 max-[960px]:grid-cols-2 max-[600px]:grid-cols-1">
      {cards.map((card) => (
        <li key={card.id} className="min-w-0">
          <ServiceCard
            href={`/services/${serviceSlug(card.title, card.shortId)}`}
            title={card.title}
            category={names[card.category] ?? null}
            cover={freelancerImageUrl(card.coverPath)}
            person={{ name: card.freelancer.name, photo: freelancerImageUrl(card.freelancer.photoPath) }}
            price={card.priceFrom ? tServices("from", { price: freelancerPrice(card.priceFrom, card.currency, locale) }) : t("askPrice")}
            rating={{ count: card.ratingCount, sum: (card.ratingAverage ?? 0) * card.ratingCount }}
          />
        </li>
      ))}
    </ul>
  );
}
