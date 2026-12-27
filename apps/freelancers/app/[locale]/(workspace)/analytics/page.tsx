import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { AnalyticsData } from "./analytics.data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("analytics");
  return { title: t("title") };
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string | string[] }> }) {
  const t = await getTranslations("analytics");
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<CardsSkeleton cards={3} />}>
        <AnalyticsData searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
