import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SavedLists } from "@/components/public/saved-lists";
import { PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { requireMember } from "@/lib/auth/session.server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("saved");
  return { title: t("title") };
}

export default async function SavedPage() {
  const t = await getTranslations("saved");
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<CardsSkeleton />}>
        <SavedData />
      </Suspense>
    </PageContainer>
  );
}

async function SavedData() {
  const { userId } = await requireMember();
  return <SavedLists userId={userId} />;
}
