import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AlternativesPageView } from "@/components/marketing/compare/alternatives-page";
import { alternativeCompetitors, alternativeRobots } from "@/lib/marketing/compare.lib";
import { getPageNow } from "@/lib/marketing/clock.server";
import { pageMetadata } from "@/lib/marketing/metadata.lib";

type Props = { params: Promise<{ locale: string; id: string }> };

// Rebuilt daily (`getPageNow`), so a comparison whose facts pass MAX_FACT_AGE_DAYS turns noindex without a deploy (compare.lib.ts).
export function generateStaticParams() {
  return alternativeCompetitors().map((competitor) => ({ id: competitor.id }));
}

const find = (id: string) => alternativeCompetitors().find((competitor) => competitor.id === id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const competitor = find(id);
  if (!competitor) return {};
  const t = await getTranslations({ locale, namespace: `competitors.${competitor.id}` });
  const meta = await pageMetadata({ locale, page: `alternatives-${competitor.id}`, path: `/alternatives/${competitor.id}`, values: { name: t("name") } });
  const robots = alternativeRobots(competitor, await getPageNow());
  return robots ? { ...meta, robots } : meta;
}

export default async function AlternativesPage({ params }: Props) {
  const { id } = await params;
  const competitor = find(id);
  if (!competitor) notFound();
  return <AlternativesPageView competitor={competitor} />;
}
