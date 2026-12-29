import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { FREELANCER_LANGUAGES, talentCategoryName } from "@workspace/lib/freelancers";
import { countFreelancerServices, listFreelancerCountries, listPublicFreelancers } from "@workspace/lib/freelancers/server";
import { placeLabel } from "@workspace/lib/places";
import { Chip, ChipRow, FilterSelect, FilterToggle, ListHeading, ListTools, LoadMore, NothingHere } from "@/components/public/list-parts";
import { PersonGrid } from "@/components/public/person-card";
import { resolveLocale } from "@/i18n/routing";
import { categoryTotals, countFilters, hasFilters, isPlainList, listHref, parseListFilters, publicMetadata, type SearchParams } from "@/lib/public/public.lib";
import { getCategories } from "@/lib/talent.server";

export const instant = false;

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [params, t, locale] = await Promise.all([searchParams, getTranslations("public.freelancers"), getLocale()]);
  return publicMetadata({ path: "/freelancers", locale: resolveLocale(locale), title: t("metaTitle"), description: t("metaDescription"), index: isPlainList(parseListFilters(params)) });
}

export default async function FreelancersPage({ searchParams }: Props) {
  const [params, t, tLanguages, locale, categories, counts, countries] = await Promise.all([searchParams, getTranslations("public"), getTranslations("languages"), getLocale(), getCategories(), countFreelancerServices(""), listFreelancerCountries()]);
  const filters = parseListFilters(params);
  const picked = categories.find((category) => category.slug === filters.category) ?? null;
  const { cards, hasMore } = await listPublicFreelancers({ ...filters, category: picked?.key ?? null, minStars: filters.stars });
  const totals = categoryTotals(categories, counts);
  const first = { ...filters, page: 1 };

  return (
    <>
      <ListHeading title={t("freelancers.title")} description={t("freelancers.body")} />
      <ListTools path="/freelancers" filters={filters} placeholder={t("freelancers.search")} active={countFilters(filters, "people")}>
        <FilterSelect name="language" label={t("filters.language")} any={t("filters.any")} value={filters.language} options={FREELANCER_LANGUAGES.map((code) => ({ value: code, label: tLanguages(code) }))} />
        <FilterSelect name="country" label={t("filters.country")} any={t("filters.any")} value={filters.country} options={countries.map((code) => ({ value: code, label: placeLabel(code, locale) }))} />
        <FilterSelect name="stars" label={t("filters.stars")} any={t("filters.any")} value={String(filters.stars || "")} options={[{ value: "4", label: t("filters.starsFrom", { stars: 4 }) }]} />
        <FilterToggle name="available" label={t("filters.available")} checked={filters.available} />
      </ListTools>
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
        <PersonGrid cards={cards} />
      ) : (
        <NothingHere filtered={hasFilters(filters)} clear="/freelancers" />
      )}
      {hasMore && <LoadMore href={listHref("/freelancers", { ...filters, page: filters.page + 1 })} />}
    </>
  );
}
