import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/seller-ui";
import { DetailSkeleton } from "../freelancers.skeletons";
import { NewSeller, type NewSellerParams } from "../new-seller.data";
import { ProfileSection } from "./profile.data";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("freelancers");
  return { title: t("metaTitle") };
}

/** A freelancer's profile: who they are, their services and earlier work (ROADMAP.md F-182). */
export default function FreelancerProfilePage({ params, searchParams }: { params: Promise<{ freelancerId: string }>; searchParams: NewSellerParams }) {
  return (
    <PageContainer>
      <Suspense fallback={<DetailSkeleton />}>
        <ProfileSection params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <NewSeller searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
