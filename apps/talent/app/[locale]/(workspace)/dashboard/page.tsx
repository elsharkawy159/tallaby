import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { requireMember } from "@/lib/auth/session.server";
import { HiringOverview } from "./hiring.data";
import { AddServiceAction, OverviewData } from "./overview.data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("overview");
  return { title: t("title") };
}

export default async function OverviewPage() {
  const t = await getTranslations("overview");
  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        actions={
          <Suspense fallback={null}>
            <Working>
              <AddServiceAction />
            </Working>
          </Suspense>
        }
      />
      <Suspense fallback={<CardsSkeleton />}>
        <Working otherwise={<HiringOverview />}>
          <OverviewData />
        </Working>
      </Suspense>
    </PageContainer>
  );
}

/** What the working side sees, or `otherwise` for the hiring one. */
async function Working({ children, otherwise = null }: { children: React.ReactNode; otherwise?: React.ReactNode }) {
  const { side } = await requireMember();
  return side === "work" ? children : otherwise;
}
