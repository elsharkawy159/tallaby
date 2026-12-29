import { ChevronDown, Search, SearchX, SlidersHorizontal } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { FREELANCER_CURRENCIES, freelancerImageUrl, freelancerPrice, serviceSlug, type FreelancerCurrency } from "@workspace/lib/freelancers";
import type { FreelancerServiceCard } from "@workspace/lib/freelancers/server";
import { cn } from "@workspace/ui/lib/utils";
import { ServiceCard } from "@/components/service-card";
import { Button, Card, EmptyState } from "@/components/ui";
import { fieldClass, SelectInput, Toggle } from "@/components/ui/fields";
import { Link } from "@/i18n/navigation";
import { localePath, resolveLocale } from "@/i18n/routing";
import { listHref, MAX_PRICE, type ListFilters } from "@/lib/public/public.lib";
import { getSavedIds } from "@/lib/saved.server";
import { SaveButton } from "./save-button.client";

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

/** A search box that opens a list. `children` are more fields of the same form. */
export async function SearchForm({ path, placeholder, q = "", large = false, className, children }: { path: string; placeholder: string; q?: string; large?: boolean; className?: string; children?: React.ReactNode }) {
  const [t, locale] = await Promise.all([getTranslations("public.list"), getLocale()]);
  return (
    <form role="search" action={localePath(path, resolveLocale(locale))} className={cn("flex min-w-0 flex-wrap gap-2", className)}>
      <label className="relative min-w-0 flex-1">
        <span className="sr-only">{placeholder}</span>
        <Search aria-hidden className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-(--s-subtle)" />
        <input type="search" name="q" defaultValue={q} maxLength={100} placeholder={placeholder} className={cn(fieldClass, "ps-10", large && "h-[52px] text-base")} />
      </label>
      <Button type="submit" variant="solid" className={cn(large && "h-[52px] px-7 text-[15px]")}>
        {t("search")}
      </Button>
      {children}
    </form>
  );
}

/** The tools of a list of services or people. The category stays when it is part of the filters. */
export async function ListTools({ path, filters, ...tools }: { path: string; filters: ListFilters; placeholder: string; active: number; children: React.ReactNode }) {
  const t = await getTranslations("public.list");
  return (
    <ToolBar
      path={path}
      q={filters.q}
      kept={{ category: filters.category, sort: filters.sort === "new" ? "new" : "" }}
      sorts={(["top", "new"] as const).map((sort) => ({ label: t(sort), href: listHref(path, { ...filters, sort, page: 1 }), active: filters.sort === sort }))}
      {...tools}
    />
  );
}

type ToolBarProps = {
  path: string;
  q: string;
  placeholder: string;
  /** What the address keeps when the form is sent and has no field of its own. */
  kept: Record<string, string>;
  sorts: { label: string; href: string; active: boolean }[];
  /** How many of the filters are on. */
  active: number;
  /** The list's own filters. */
  children: React.ReactNode;
};

/** Search, filters and order. */
export async function ToolBar({ path, q, placeholder, kept, sorts, active, children }: ToolBarProps) {
  const t = await getTranslations("public.list");
  return (
    <div className="flex flex-wrap items-start gap-2.5">
      <SearchForm path={path} placeholder={placeholder} q={q} className="flex-1 basis-72">
        {Object.entries(kept).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
        {/* Someone can open it before the page is ready. */}
        <details open={active > 0} suppressHydrationWarning className="group basis-full">
          <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 text-[13px] font-semibold text-(--s-link) [&::-webkit-details-marker]:hidden">
            <SlidersHorizontal aria-hidden className="size-4" />
            {active > 0 ? t("filtersOn", { count: active }) : t("filters")}
            <ChevronDown aria-hidden className="size-4 transition-transform duration-150 group-open:rotate-180" />
          </summary>
          <div className="mt-1.5 flex flex-wrap items-end gap-3 max-[600px]:grid max-[600px]:grid-cols-2">
            {children}
            <Button type="submit" variant="outline">
              {t("apply")}
            </Button>
          </div>
        </details>
      </SearchForm>
      <div role="group" aria-label={t("sort")} className="flex gap-1.5">
        {sorts.map(({ label, href, active: picked }) => (
          <Chip key={href} href={href} active={picked}>
            {label}
          </Chip>
        ))}
      </div>
    </div>
  );
}

const FILTER_LABEL = "text-xs font-semibold text-(--s-muted)";

/** One filter with a few answers. The empty one means any. */
export function FilterSelect({ name, label, any, value, options }: { name: string; label: string; any: string; value: string; options: { value: string; label: string }[] }) {
  return (
    <label className="flex min-w-40 flex-col gap-1.5 max-[600px]:min-w-0">
      <span className={FILTER_LABEL}>{label}</span>
      {/* The key starts the box over when a link changes the filters. */}
      <SelectInput key={value} name={name} defaultValue={value}>
        <option value="">{any}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </SelectInput>
    </label>
  );
}

export function FilterToggle({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return <Toggle key={String(checked)} name={name} value="1" label={label} defaultChecked={checked} className="min-h-(--s-h-field) max-[600px]:col-span-2" />;
}

/** The most to pay, in one currency: prices in different ones can't be compared. */
export async function PriceFilter({ price, currency }: { price: number; currency: FreelancerCurrency }) {
  const [t, tCurrencies] = await Promise.all([getTranslations("public.filters"), getTranslations("currencies")]);
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5 max-[600px]:col-span-2">
      <legend className={cn(FILTER_LABEL, "mb-1.5")}>{t("price")}</legend>
      <div className="flex gap-2">
        <input key={price} type="number" name="price" inputMode="numeric" min={1} max={MAX_PRICE} defaultValue={price || ""} aria-label={t("price")} dir="ltr" className={cn(fieldClass, "w-28 min-w-0 max-[600px]:flex-1 rtl:text-right")} />
        <SelectInput key={currency} name="currency" defaultValue={currency} aria-label={t("currency")}>
          {FREELANCER_CURRENCIES.map((code) => (
            <option key={code} value={code}>
              {tCurrencies(code)}
            </option>
          ))}
        </SelectInput>
      </div>
    </fieldset>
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

type Empty = { title: string; body: string; href: string; action: string };

/** Nothing found, or nothing there yet: then freelancers are invited, or whatever `empty` says. */
export async function NothingHere({ filtered, clear, empty }: { filtered: boolean; clear: string; empty?: Empty }) {
  const t = await getTranslations("public.list");
  const shown = filtered ? { title: t("noneTitle"), body: t("noneBody"), href: clear, action: t("clear") } : (empty ?? { title: t("emptyTitle"), body: t("emptyBody"), href: "/join", action: t("join") });
  return (
    <Card>
      <EmptyState
        icon={SearchX}
        title={shown.title}
        description={shown.body}
        action={
          <Button asChild variant="outline">
            <Link href={shown.href}>{shown.action}</Link>
          </Button>
        }
      />
    </Card>
  );
}

export async function ServiceGrid({ cards, names }: { cards: FreelancerServiceCard[]; /** Category names by key. */ names: Record<string, string> }) {
  const [t, tServices, locale, saved] = await Promise.all([getTranslations("public"), getTranslations("services"), getLocale(), getSavedIds()]);
  return (
    <ul className="grid grid-cols-3 gap-4 max-[960px]:grid-cols-2 max-[600px]:grid-cols-1">
      {cards.map((card) => (
        <li key={card.id} className="min-w-0">
          <ServiceCard
            href={`/services/${serviceSlug(card.title, card.shortId)}`}
            action={<SaveButton kind="service" id={card.id} name={card.title} saved={saved && saved.has(card.id)} page={`/services/${card.shortId}`} />}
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
