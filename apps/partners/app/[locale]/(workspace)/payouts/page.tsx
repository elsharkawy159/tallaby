import { Suspense } from "react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { LoadingCards, PageContainer, PageHeader } from "@/components/ui";
import { requireFreshPartner } from "@/lib/auth/session.server";
import { programNumbers } from "@/lib/program.lib";
import { PayoutsData } from "./payouts.data";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("payouts") };
}

export default async function PayoutsPage() {
  const partner = await requireFreshPartner();
  const [t, locale] = await Promise.all([getTranslations("payouts"), getLocale()]);
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("body", { minimum: programNumbers(locale).minimum })} />
      <Suspense fallback={<LoadingCards label={t("loading")} />}>
        <PayoutsData partner={partner} />
      </Suspense>
    </PageContainer>
  );
}
