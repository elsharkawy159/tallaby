import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ListHeading } from "@/components/public/list-parts";
import { ServiceList } from "@/components/public/service-list";
import { resolveLocale } from "@/i18n/routing";
import { isPlainList, parseListFilters, publicMetadata, type SearchParams } from "@/lib/public/public.lib";

export const instant = false;

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [params, t, locale] = await Promise.all([searchParams, getTranslations("public.services"), getLocale()]);
  return publicMetadata({ path: "/services", locale: resolveLocale(locale), title: t("metaTitle"), description: t("metaDescription"), index: isPlainList(parseListFilters(params)) });
}

export default async function ServicesPage({ searchParams }: Props) {
  const [params, t] = await Promise.all([searchParams, getTranslations("public.services")]);
  return (
    <>
      <ListHeading title={t("title")} description={t("body")} />
      <ServiceList category={null} filters={parseListFilters(params)} />
    </>
  );
}
