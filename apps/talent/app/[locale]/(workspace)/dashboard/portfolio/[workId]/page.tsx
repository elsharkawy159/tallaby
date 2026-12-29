import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getOwnWork } from "@workspace/lib/freelancers/server";
import { PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { requireFreelancer } from "@/lib/auth/session.server";
import { WorkForm } from "../work-form.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("portfolio");
  return { title: t("editTitle") };
}

type Props = { params: Promise<{ workId: string }> };

export default async function EditWorkPage({ params }: Props) {
  const t = await getTranslations("portfolio");
  return (
    <PageContainer narrow>
      <PageHeader back={{ href: "/dashboard/portfolio", label: t("title") }} title={t("editTitle")} />
      <Suspense fallback={<CardsSkeleton />}>
        <EditWork params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function EditWork({ params }: Props) {
  const [{ workId }, { userId }] = await Promise.all([params, requireFreelancer()]);
  const work = await getOwnWork(userId, workId);
  if (!work) notFound();
  return <WorkForm id={work.id} work={work} />;
}
