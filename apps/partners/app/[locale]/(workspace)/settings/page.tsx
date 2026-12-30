import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LoadingCards, PageContainer, PageHeader } from "@/components/ui";
import { requireFreshPartner } from "@/lib/auth/session.server";
import { SettingsData } from "./settings.data";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("settings") };
}

export default async function SettingsPage() {
  const partner = await requireFreshPartner();
  const t = await getTranslations("settings");
  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("body")} />
      <Suspense fallback={<LoadingCards label={t("loading")} cards={4} />}>
        <SettingsData partner={partner} />
      </Suspense>
    </PageContainer>
  );
}
