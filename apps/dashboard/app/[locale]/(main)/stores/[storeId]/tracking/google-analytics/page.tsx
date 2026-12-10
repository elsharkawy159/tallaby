import { Suspense } from "react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { listStoreIntegrations } from "@workspace/lib/integrations/server";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { loadStorePage } from "@/lib/stores/store-page.server";
import { IntegrationSettings } from "../../apps/_settings/integration-settings.client";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("trackingTools.googleAnalytics");
  return { title: t("title") };
}

/** Tracking tools › Google Analytics settings (ROADMAP.md F-120): the Google Analytics app's own form. */
export default function GoogleAnalyticsSettingsPage({ params }: { params: Promise<{ storeId: string }> }) {
  const t = useTranslations("trackingTools.googleAnalytics");
  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<FormCardSkeleton rows={3} />}>
        <GoogleAnalyticsSettingsPageContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function GoogleAnalyticsSettingsPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadStorePage(storeId);
  const summaries = await listStoreIntegrations(store.sellerId, store.id);
  if (!summaries) notFound();

  return (
    <IntegrationSettings
      storeId={store.id}
      provider="google_analytics"
      summaries={summaries}
      store={{ hasCustomDomain: false, metaDomainToken: null }}
      categories={[]}
      readOnly={store.status !== "active"}
      googleSheetsEnabled={false}
    />
  );
}
