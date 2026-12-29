import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getApp } from "@workspace/apps";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { AppScreen } from "../../apps/_settings/app-screen.data";
import { SettingsHeader } from "../settings-header";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("storeSettingsMenu");
  return { title: t("priceRounding") };
}

/** Store settings › Round prices (was an app until F-193). */
export default function PriceRoundingPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <>
      <SettingsHeader page="priceRounding" />
      <Suspense fallback={<FormCardSkeleton rows={3} />}>
        <PriceRoundingPageContent params={params} />
      </Suspense>
    </>
  );
}

async function PriceRoundingPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  return <AppScreen storeId={(await params).storeId} manifest={getApp("price_rounding")!} />;
}
