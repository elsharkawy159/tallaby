import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { freelancerImageUrl } from "@workspace/lib/freelancers";
import { getOwnService } from "@workspace/lib/freelancers/server";
import { PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { requireFreelancer } from "@/lib/auth/session.server";
import { categoryOptions } from "@/lib/talent.server";
import { ServiceForm } from "../service-form.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("services");
  return { title: t("editTitle") };
}

type Props = { params: Promise<{ serviceId: string }> };

export default async function EditServicePage({ params }: Props) {
  const t = await getTranslations("services");
  return (
    <PageContainer>
      <PageHeader back={{ href: "/dashboard/services", label: t("title") }} title={t("editTitle")} />
      <Suspense fallback={<CardsSkeleton />}>
        <EditService params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function EditService({ params }: Props) {
  const [{ serviceId }, { userId, freelancer }] = await Promise.all([params, requireFreelancer()]);
  const service = await getOwnService(userId, serviceId);
  if (!service) notFound();
  const categories = await categoryOptions((service.edit ?? service.content).category);
  return <ServiceForm id={service.id} service={service} categories={categories} person={{ name: freelancer.displayName, photo: freelancerImageUrl(freelancer.photoPath) }} />;
}
