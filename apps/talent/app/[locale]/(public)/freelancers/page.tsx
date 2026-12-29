import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { freelancerImageUrl, talentCategoryName } from "@workspace/lib/freelancers";
import { countFreelancerServices, listPublicFreelancers, type PublicFreelancerCard } from "@workspace/lib/freelancers/server";
import { placeLabel } from "@workspace/lib/places";
import { Chip, ChipRow, ListHeading, ListTools, LoadMore, NothingHere } from "@/components/public/list-parts";
import { Rating } from "@/components/service-card";
import { Card } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";
import { Link } from "@/i18n/navigation";
import { resolveLocale } from "@/i18n/routing";
import { categoryTotals, isPlainList, listHref, parseListFilters, publicMetadata, type SearchParams } from "@/lib/public/public.lib";
import { getCategories } from "@/lib/talent.server";

export const instant = false;

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [params, t, locale] = await Promise.all([searchParams, getTranslations("public.freelancers"), getLocale()]);
  return publicMetadata({ path: "/freelancers", locale: resolveLocale(locale), title: t("metaTitle"), description: t("metaDescription"), index: isPlainList(parseListFilters(params)) });
}

export default async function FreelancersPage({ searchParams }: Props) {
  const [params, t, locale, categories, counts] = await Promise.all([searchParams, getTranslations("public"), getLocale(), getCategories(), countFreelancerServices("")]);
  const filters = parseListFilters(params);
  const picked = categories.find((category) => category.slug === filters.category) ?? null;
  const { cards, hasMore } = await listPublicFreelancers({ ...filters, category: picked?.key ?? null });
  const totals = categoryTotals(categories, counts);
  const first = { ...filters, page: 1 };

  return (
    <>
      <ListHeading title={t("freelancers.title")} description={t("freelancers.body")} />
      <ListTools path="/freelancers" filters={filters} placeholder={t("freelancers.search")} />
      <ChipRow label={t("list.categories")}>
        <Chip href={listHref("/freelancers", { ...first, category: "" })} active={!picked}>
          {t("list.all")}
        </Chip>
        {categories
          .filter((category) => category === picked || (category.parentKey === null && totals[category.key]))
          .map((category) => (
            <Chip key={category.key} href={listHref("/freelancers", { ...first, category: category.slug })} active={category === picked}>
              {talentCategoryName(category, locale)}
            </Chip>
          ))}
      </ChipRow>
      {cards.length > 0 ? (
        <ul className="grid grid-cols-3 gap-4 max-[960px]:grid-cols-2 max-[600px]:grid-cols-1">
          {cards.map((card) => (
            <li key={card.username} className="min-w-0">
              <PersonCard card={card} locale={locale} />
            </li>
          ))}
        </ul>
      ) : (
        <NothingHere filtered={Boolean(filters.q || picked)} clear="/freelancers" />
      )}
      {hasMore && <LoadMore href={listHref("/freelancers", { ...filters, page: filters.page + 1 })} />}
    </>
  );
}

const SHOWN_SKILLS = 4;

async function PersonCard({ card, locale }: { card: PublicFreelancerCard; locale: string }) {
  const t = await getTranslations("public");
  const place = [card.city, card.country && placeLabel(card.country, locale)].filter(Boolean).join(t("comma"));
  return (
    <Card className="relative flex h-full flex-col gap-3.5 p-(--s-pad-card) transition-shadow duration-150 hover:shadow-(--s-shadow-hover) has-[a:focus-visible]:border-(--s-primary)">
      <div className="flex items-center gap-3.5">
        <Avatar name={card.name} src={freelancerImageUrl(card.photoPath)} size={60} />
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-(--s-ink)">
            <Link href={`/freelancers/${card.username}`} className="outline-none after:absolute after:inset-0">
              <bdi>{card.name}</bdi>
            </Link>
          </h2>
          <p className="truncate text-[13px] text-(--s-body)">
            <bdi>{card.jobTitle}</bdi>
          </p>
          <p className="truncate text-xs text-(--s-subtle)">{place}</p>
        </div>
      </div>
      {card.skills.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {card.skills.slice(0, SHOWN_SKILLS).map((skill) => (
            <li key={skill} className="max-w-full truncate rounded-full bg-(--s-fill) px-2.5 py-1 text-xs text-(--s-muted)">
              {skill}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-(--s-line-soft) pt-3">
        {card.ratingCount > 0 && <Rating count={card.ratingCount} sum={(card.ratingAverage ?? 0) * card.ratingCount} />}
        <span className="text-xs text-(--s-subtle)">{card.isAvailable ? t("servicesCount", { count: card.services }) : t("busy")}</span>
      </div>
    </Card>
  );
}
