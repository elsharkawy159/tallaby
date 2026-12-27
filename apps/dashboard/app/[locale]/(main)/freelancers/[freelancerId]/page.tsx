import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/seller-ui";
import { DetailSkeleton } from "../freelancers.skeletons";
import { ProfileSection } from "./profile.data";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("freelancers");
  return { title: t("metaTitle") };
}

/** A freelancer's profile: who they are, their services and earlier work (ROADMAP.md F-182). */
export default function FreelancerProfilePage({ params }: { params: Promise<{ freelancerId: string }> }) {
  return (
    <PageContainer>
      <Suspense fallback={<DetailSkeleton />}>
        <ProfileSection params={params} />
      </Suspense>
    </PageContainer>
  );
}
