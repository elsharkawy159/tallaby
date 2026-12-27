import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/seller-ui";
import { DetailSkeleton } from "../../freelancers.skeletons";
import { ServiceSection } from "./service.data";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("freelancers");
  return { title: t("metaTitle") };
}

/** One approved service: pictures, price, contact and ratings (ROADMAP.md F-182). */
export default function FreelancerServicePage({ params }: { params: Promise<{ serviceId: string }> }) {
  return (
    <PageContainer>
      <Suspense fallback={<DetailSkeleton />}>
        <ServiceSection params={params} />
      </Suspense>
    </PageContainer>
  );
}
