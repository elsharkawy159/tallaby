import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/seller-ui";
import { DetailSkeleton } from "../../freelancers.skeletons";
import { NewSeller, type NewSellerParams } from "../../new-seller.data";
import { ServiceSection } from "./service.data";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("freelancers");
  return { title: t("metaTitle") };
}

/** One approved service: pictures, price, contact and ratings (ROADMAP.md F-182). */
export default function FreelancerServicePage({ params, searchParams }: { params: Promise<{ serviceId: string }>; searchParams: NewSellerParams }) {
  return (
    <PageContainer>
      <Suspense fallback={<DetailSkeleton />}>
        <ServiceSection params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <NewSeller searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
