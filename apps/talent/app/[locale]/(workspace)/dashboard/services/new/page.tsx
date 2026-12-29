import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import { Package } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { freelancerImageUrl } from "@workspace/lib/freelancers";
import { listOwnServices } from "@workspace/lib/freelancers/server";
import { Card, EmptyState, PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { requireFreelancer } from "@/lib/auth/session.server";
import { categoryOptions, getSettings } from "@/lib/talent.server";
import { AddPhotoFirst } from "../services.data";
import { ServiceForm } from "../service-form.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("services");
  return { title: t("newTitle") };
}

export default async function NewServicePage() {
  const t = await getTranslations("services");
  return (
    <PageContainer>
      <PageHeader back={{ href: "/dashboard/services", label: t("title") }} title={t("newTitle")} description={t("newDescription")} />
      <Suspense fallback={<CardsSkeleton />}>
        <NewService />
      </Suspense>
    </PageContainer>
  );
}

/** The id is made here, so sending the form twice saves one service. */
async function NewService() {
  const { userId, freelancer } = await requireFreelancer();
  if (!freelancer.photoPath) {
    return (
      <Card>
        <AddPhotoFirst />
      </Card>
    );
  }
  const [services, { maxServices }, categories] = await Promise.all([listOwnServices(userId), getSettings(), categoryOptions(null)]);
  if (services.length >= maxServices) {
    const t = await getTranslations("services");
    return (
      <Card>
        <EmptyState icon={Package} title={t("used", { count: services.length, max: maxServices })} description={t("full")} />
      </Card>
    );
  }
  return <ServiceForm id={randomUUID()} service={null} categories={categories} person={{ name: freelancer.displayName, photo: freelancerImageUrl(freelancer.photoPath) }} />;
}
