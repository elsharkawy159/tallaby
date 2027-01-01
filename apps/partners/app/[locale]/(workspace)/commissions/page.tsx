import { Suspense } from "react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { LoadingCards, PageContainer, PageHeader } from "@/components/ui";
import { requirePartner } from "@/lib/auth/session.server";
import { commissionsQuery, type AddressParams } from "@/lib/list-query.lib";
import { programNumbers } from "@/lib/program.lib";
import { CommissionsData } from "./commissions.data";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("commissions") };
}

export default async function CommissionsPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const partner = await requirePartner();
  const [t, locale, params] = await Promise.all([getTranslations("commissions"), getLocale(), searchParams]);
  const { rate, months } = programNumbers(locale, partner.terms);
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("body", { rate, months })} />
      <Suspense fallback={<LoadingCards label={t("loading")} cards={1} />}>
        <CommissionsData partnerId={partner.id} query={commissionsQuery(params)} />
      </Suspense>
    </PageContainer>
  );
}
