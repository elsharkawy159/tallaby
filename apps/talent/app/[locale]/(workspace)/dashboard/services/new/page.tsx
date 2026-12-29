import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import { Package } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { FREELANCER_MAX_SERVICES, freelancerImageUrl } from "@workspace/lib/freelancers";
import { listOwnServices } from "@workspace/lib/freelancers/server";
import { Card, EmptyState, PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { requireFreelancer } from "@/lib/auth/session.server";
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
  if ((await listOwnServices(userId)).length >= FREELANCER_MAX_SERVICES) {
    const t = await getTranslations("services");
    return (
      <Card>
        <EmptyState icon={Package} title={t("used", { count: FREELANCER_MAX_SERVICES, max: FREELANCER_MAX_SERVICES })} description={t("full")} />
      </Card>
    );
  }
  return <ServiceForm id={randomUUID()} service={null} person={{ name: freelancer.displayName, photo: freelancerImageUrl(freelancer.photoPath) }} />;
}
