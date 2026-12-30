import { Suspense } from "react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { AddAffiliateData, AffiliatesData } from "./affiliates.data";

export const instant = true;

type Params = Promise<{ storeId: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("affiliates");
  return { title: t("title") };
}

/** Marketing › Affiliates (0237, ROADMAP.md F-199). The title is in the static shell; the list streams. */
export default function AffiliatesPage({ params }: { params: Params }) {
  const t = useTranslations("affiliates");
  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Suspense>
            <AddAffiliateData params={params} />
          </Suspense>
        }
      />
      <Suspense fallback={<FormCardSkeleton rows={5} />}>
        <AffiliatesData params={params} />
      </Suspense>
    </PageContainer>
  );
}
