import { Suspense } from "react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { MULTI_PIXEL_PROVIDERS, type PixelProvider } from "@workspace/lib/integrations";
import { listStoreIntegrations } from "@workspace/lib/integrations/server";
import { appPaths, getApp } from "@workspace/apps";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { loadStorePage } from "@/lib/stores/store-page.server";
import { PixelSettings } from "./pixels.client";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("trackingTools.pixels");
  return { title: t("title") };
}

/** Tracking tools › Pixel settings (ROADMAP.md F-120): the store's Facebook, TikTok and Snapchat pixel ids. */
export default function PixelSettingsPage({ params }: { params: Promise<{ storeId: string }> }) {
  const t = useTranslations("trackingTools.pixels");
  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<FormCardSkeleton rows={3} />}>
        <PixelSettingsPageContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function PixelSettingsPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadStorePage(storeId);
  const integrations = await listStoreIntegrations(store.sellerId, store.id);
  if (!integrations) notFound();

  const pixels = Object.fromEntries(
    MULTI_PIXEL_PROVIDERS.map((provider) => [provider, integrations.find((item) => item.provider === provider)?.details.pixelIds ?? []]),
  ) as Record<PixelProvider, string[]>;

  return (
    <PixelSettings
      storeId={store.id}
      pixels={pixels}
      capiConnected={integrations.some((item) => item.provider === "meta_capi" && item.credentialsSaved)}
      metaSettingsHref={appPaths.settings(store.id, getApp("meta_pixel")!)}
      published={store.siteStatus === "published"}
      readOnly={store.status !== "active"}
    />
  );
}
