import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { ServicesData } from "./services.data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("services");
  return { title: t("title") };
}

export default async function ServicesPage() {
  const t = await getTranslations("services");
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<CardsSkeleton />}>
        <ServicesData />
      </Suspense>
    </PageContainer>
  );
}
