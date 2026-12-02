import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { listStoreIntegrations } from "@workspace/lib/integrations/server";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { loadStorePage } from "@/lib/stores/store-page.server";
import { IntegrationSettings } from "../../apps/_settings/integration-settings.client";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("trackingTools.googleAnalytics");
  return { title: t("title") };
}

/** Tracking tools › Google Analytics settings (ROADMAP.md F-120): the Google Analytics app's own form. */
export default async function GoogleAnalyticsSettingsPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadStorePage(storeId);
  const [t, summaries] = await Promise.all([getTranslations("trackingTools.googleAnalytics"), listStoreIntegrations(store.sellerId, store.id)]);
  if (!summaries) notFound();

  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("description")} />
      <IntegrationSettings
        storeId={store.id}
        provider="google_analytics"
        summaries={summaries}
        store={{ hasCustomDomain: false, metaDomainToken: null }}
        categories={[]}
        readOnly={store.status !== "active"}
        googleSheetsEnabled={false}
      />
    </PageContainer>
  );
}
