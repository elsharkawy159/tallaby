import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LoadingCards, PageContainer, PageHeader } from "@/components/ui";
import { requirePartner } from "@/lib/auth/session.server";
import { merchantsQuery, type AddressParams } from "@/lib/list-query.lib";
import { MerchantsData } from "./merchants.data";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("merchants") };
}

export default async function MerchantsPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const partner = await requirePartner();
  const [t, params] = await Promise.all([getTranslations("merchants"), searchParams]);
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("body")} />
      <Suspense fallback={<LoadingCards label={t("loading")} cards={1} />}>
        <MerchantsData partnerId={partner.id} query={merchantsQuery(params)} />
      </Suspense>
    </PageContainer>
  );
}
