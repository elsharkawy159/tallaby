import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import { Images } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { FREELANCER_MAX_WORKS } from "@workspace/lib/freelancers";
import { listOwnWorks } from "@workspace/lib/freelancers/server";
import { Card, EmptyState, PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { requireFreelancer } from "@/lib/auth/session.server";
import { WorkForm } from "../work-form.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("portfolio");
  return { title: t("newTitle") };
}

export default async function NewWorkPage() {
  const t = await getTranslations("portfolio");
  return (
    <PageContainer narrow>
      <PageHeader back={{ href: "/dashboard/portfolio", label: t("title") }} title={t("newTitle")} description={t("newDescription")} />
      <Suspense fallback={<CardsSkeleton />}>
        <NewWork />
      </Suspense>
    </PageContainer>
  );
}

/** The id is made here, so sending the form twice saves one work. */
async function NewWork() {
  const { userId } = await requireFreelancer();
  if ((await listOwnWorks(userId)).length >= FREELANCER_MAX_WORKS) {
    const t = await getTranslations("portfolio");
    return (
      <Card>
        <EmptyState icon={Images} title={t("used", { count: FREELANCER_MAX_WORKS, max: FREELANCER_MAX_WORKS })} description={t("full")} />
      </Card>
    );
  }
  return <WorkForm id={randomUUID()} work={null} />;
}
