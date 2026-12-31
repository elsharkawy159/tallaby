import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { loadStorePage } from "@/lib/stores/store-page.server";
import { DeveloperApiSettings } from "../../apps/_settings/developer-api/developer-api.data";
import { ApiKeysPlanBadge } from "../api-keys-plan-badge";
import { DevelopersTabs } from "../developers-tabs.client";
import { SettingsHeader } from "../settings-header";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("storeSettingsMenu");
  return { title: t("apiKeys") };
}

/** Store settings › Developers › API keys and webhooks (F-17d, was an app until F-192). Owner only. */
export default function ApiKeysPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <>
      <SettingsHeader page="developers" />
      <Suspense fallback={<FormCardSkeleton rows={3} />}>
        <ApiKeysTab params={params} />
      </Suspense>
    </>
  );
}

async function ApiKeysTab({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  return (
    <DevelopersTabs storeId={storeId} tab="apiKeys" apiKeysBadge={<ApiKeysPlanBadge storeId={storeId} />}>
      <Suspense fallback={<FormCardSkeleton rows={3} />}>
        <ApiKeysContent storeId={storeId} />
      </Suspense>
    </DevelopersTabs>
  );
}

async function ApiKeysContent({ storeId }: { storeId: string }) {
  const store = await loadStorePage(storeId);
  return <DeveloperApiSettings store={store} readOnly={store.status !== "active"} />;
}
