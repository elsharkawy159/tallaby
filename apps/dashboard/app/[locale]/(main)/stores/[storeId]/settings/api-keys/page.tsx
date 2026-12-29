import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { loadStorePage } from "@/lib/stores/store-page.server";
import { DeveloperApiSettings } from "../../apps/_settings/developer-api/developer-api.data";
import { SettingsHeader } from "../settings-header";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("storeSettingsMenu");
  return { title: t("apiKeys") };
}

/** Store settings › API keys and webhooks (F-17d, was an app until F-192). Owner only. */
export default function ApiKeysPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <>
      <SettingsHeader page="apiKeys" />
      <Suspense fallback={<FormCardSkeleton rows={3} />}>
        <ApiKeysContent params={params} />
      </Suspense>
    </>
  );
}

async function ApiKeysContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadStorePage(storeId);
  return <DeveloperApiSettings store={store} readOnly={store.status !== "active"} />;
}
