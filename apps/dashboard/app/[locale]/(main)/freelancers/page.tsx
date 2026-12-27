import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/seller-ui";
import { FreelancersSection } from "./freelancers.data";
import { FreelancersSkeleton } from "./freelancers.skeletons";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("freelancers");
  return { title: t("metaTitle") };
}

/** Freelancers ("المستقلون", ROADMAP.md F-182): approved services a seller can compare and contact. */
export default function FreelancersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <PageContainer>
      <Suspense fallback={<FreelancersSkeleton />}>
        <FreelancersSection searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
