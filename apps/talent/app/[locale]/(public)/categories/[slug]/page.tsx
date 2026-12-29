import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { talentCategoryName } from "@workspace/lib/freelancers";
import { countFreelancerServices } from "@workspace/lib/freelancers/server";
import { ListHeading } from "@/components/public/list-parts";
import { ServiceList } from "@/components/public/service-list";
import { resolveLocale } from "@/i18n/routing";
import { categoryTotals, isIndexedCategory, isPlainList, parseListFilters, publicMetadata, type SearchParams } from "@/lib/public/public.lib";
import { getCategories } from "@/lib/talent.server";

export const instant = false;

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> };

async function readCategory(params: Props["params"]) {
  const [{ slug }, categories] = await Promise.all([params, getCategories()]);
  return categories.find((category) => category.slug === slug) ?? notFound();
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [category, query, t, locale, categories, counts] = await Promise.all([readCategory(params), searchParams, getTranslations("public.category"), getLocale(), getCategories(), countFreelancerServices("")]);
  const name = talentCategoryName(category, locale);
  return publicMetadata({
    path: `/categories/${category.slug}`,
    locale: resolveLocale(locale),
    title: t("metaTitle", { name }),
    description: t("metaDescription", { name }),
    // A page with one or two services has nothing of its own to say.
    index: isPlainList({ ...parseListFilters(query), category: "" }) && isIndexedCategory(categoryTotals(categories, counts)[category.key]),
  });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const [category, query, t, locale] = await Promise.all([readCategory(params), searchParams, getTranslations("public.category"), getLocale()]);
  return (
    <>
      <ListHeading title={talentCategoryName(category, locale)} description={t("body")} />
      <ServiceList category={category} filters={{ ...parseListFilters(query), category: "" }} />
    </>
  );
}
