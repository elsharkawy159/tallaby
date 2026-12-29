import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { JobsData } from "./jobs.data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("jobs");
  return { title: t("title") };
}

export default async function JobsPage() {
  const t = await getTranslations("jobs");
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<CardsSkeleton />}>
        <JobsData />
      </Suspense>
    </PageContainer>
  );
}
