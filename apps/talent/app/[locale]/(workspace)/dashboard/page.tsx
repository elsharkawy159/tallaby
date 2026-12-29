import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { AddServiceAction, OverviewData } from "./overview.data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("overview");
  return { title: t("title") };
}

export default async function OverviewPage() {
  const t = await getTranslations("overview");
  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        actions={
          <Suspense fallback={null}>
            <AddServiceAction />
          </Suspense>
        }
      />
      <Suspense fallback={<CardsSkeleton />}>
        <OverviewData />
      </Suspense>
    </PageContainer>
  );
}
