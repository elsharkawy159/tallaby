import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { listJobStores } from "@workspace/lib/freelancers/server";
import { PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { requireClient } from "@/lib/auth/session.server";
import { categoryOptions } from "@/lib/talent.server";
import { JobForm } from "../job-form.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("jobs");
  return { title: t("newTitle") };
}

export default async function NewJobPage() {
  const t = await getTranslations("jobs");
  return (
    <PageContainer narrow>
      <PageHeader back={{ href: "/dashboard/jobs", label: t("title") }} title={t("newTitle")} description={t("newDescription")} />
      <Suspense fallback={<CardsSkeleton />}>
        <NewJob />
      </Suspense>
    </PageContainer>
  );
}

/** The id is made here, so sending the form twice saves one job. */
async function NewJob() {
  const { userId } = await requireClient();
  const [stores, categories] = await Promise.all([listJobStores(userId), categoryOptions(null)]);
  return <JobForm id={randomUUID()} job={null} categories={categories} stores={stores} />;
}
