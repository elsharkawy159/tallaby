import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/seller-ui";
import { PageHeaderSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { ListCardSkeleton } from "@/app/[locale]/(main)/_components/home.skeletons";
import { WebsiteOverview } from "./website-overview.client";
import { loadWebsiteOverview, loadWebsiteStore } from "./website.data";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("websiteOverview");
  return { title: t("title") };
}

/**
 * Website › Overview (PLAN.md P4-12): live address, publish state, Edit ·
 * Preview · Publish, the draft and published site in tabs, and
 * revision history.
 * Every button calls the store-scoped editor actions, which re-check the store.
 */
export default function WebsiteOverviewPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <PageContainer>
      <Suspense
        fallback={
          <>
            <PageHeaderSkeleton />
            <ListCardSkeleton rows={5} />
          </>
        }
      >
        <WebsiteOverviewContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function WebsiteOverviewContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadWebsiteStore(storeId);
  const data = await loadWebsiteOverview(store);

  return <WebsiteOverview data={data} />;
}
