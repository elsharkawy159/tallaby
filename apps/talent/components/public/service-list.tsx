import { getLocale, getTranslations } from "next-intl/server";
import { talentCategoryName, talentCategoryNames, type TalentCategory } from "@workspace/lib/freelancers";
import { countFreelancerServices, listFreelancerServices } from "@workspace/lib/freelancers/server";
import { categoryTotals, countFilters, DELIVERY_CHOICES, hasFilters, listHref, type ListFilters } from "@/lib/public/public.lib";
import { getCategories } from "@/lib/talent.server";
import { Chip, ChipRow, FilterSelect, ListTools, LoadMore, NothingHere, PriceFilter, ServiceGrid } from "./list-parts";

/** Services of every category, or of one with its subcategories. Read fresh: a paused or deleted one is gone at once. */
export async function ServiceList({ category, filters }: { category: TalentCategory | null; filters: ListFilters }) {
  const path = category ? `/categories/${category.slug}` : "/services";
  const [t, locale, categories, counts, { cards, hasMore }] = await Promise.all([
    getTranslations("public"),
    getLocale(),
    getCategories(),
    countFreelancerServices(filters.q),
    listFreelancerServices({
      ...filters,
      category: category?.key ?? null,
      maxPrice: filters.price ? { amount: filters.price, currency: filters.currency } : null,
      maxDays: filters.days,
      minStars: filters.stars,
    }),
  ]);
  const totals = categoryTotals(categories, counts);
  const main = category?.parentKey ?? category?.key;
  const keep = { ...filters, category: "", page: 1 };
  const chip = (one: TalentCategory) => (
    <Chip key={one.key} href={listHref(`/categories/${one.slug}`, keep)} active={one.key === category?.key || one.key === main}>
      {talentCategoryName(one, locale)}
    </Chip>
  );
  const shown = (parentKey: string | null) => categories.filter((one) => one.parentKey === parentKey && (totals[one.key] || one.key === category?.key || one.key === main));
  const subcategories = main ? shown(main) : [];

  return (
    <>
      <ListTools path={path} filters={{ ...filters, category: "" }} placeholder={t("services.search")} active={countFilters(filters, "services")}>
        <PriceFilter price={filters.price} currency={filters.currency} />
        <FilterSelect name="days" label={t("filters.days")} any={t("filters.any")} value={String(filters.days || "")} options={DELIVERY_CHOICES.map((days) => ({ value: String(days), label: t("service.days", { days }) }))} />
        <FilterSelect name="stars" label={t("filters.stars")} any={t("filters.any")} value={String(filters.stars || "")} options={[{ value: "4", label: t("filters.starsFrom", { stars: 4 }) }]} />
      </ListTools>
      <ChipRow label={t("list.categories")}>
        <Chip href={listHref("/services", keep)} active={!category}>
          {t("list.all")}
        </Chip>
        {shown(null).map(chip)}
      </ChipRow>
      {subcategories.length > 0 && <ChipRow label={t("list.subcategories")}>{subcategories.map(chip)}</ChipRow>}
      {cards.length > 0 ? <ServiceGrid cards={cards} names={talentCategoryNames(categories, locale)} /> : <NothingHere filtered={hasFilters(filters) || category !== null} clear="/services" />}
      {hasMore && <LoadMore href={listHref(path, { ...keep, page: filters.page + 1 })} />}
    </>
  );
}
