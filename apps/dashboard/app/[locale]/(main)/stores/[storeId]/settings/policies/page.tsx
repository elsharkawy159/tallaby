import { Suspense } from "react";
import { SettingsTabSkeleton } from "../settings.skeleton";
import { getSellerProfile } from "@/lib/sellers/seller-profile.server";
import { loadStorePageAccess } from "@/lib/stores/store-page.server";
import { PoliciesSection } from "./policies.client";
import { SettingsHeader } from "../settings-header";

export const instant = true;

/**
 * Store settings › Policies (F-46c; moved from /settings, owner 2026-11-27).
 * The text is the seller account's (`sellers.return_policy` …), shown on every
 * store; the action writes the session seller only. The store is checked first
 * (a foreign or deleted store is a 404).
 */
export default function StorePoliciesPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <>
      <SettingsHeader page="policies" />
      <Suspense fallback={<SettingsTabSkeleton />}>
        <StorePoliciesPageContent params={params} />
      </Suspense>
    </>
  );
}

async function StorePoliciesPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  await loadStorePageAccess(storeId);
  const profile = await getSellerProfile();
  if (!profile.success || !profile.data) throw new Error("Failed to load the seller's policies");
  const { returnPolicy, shippingPolicy, privacyPolicy } = profile.data;

  return <PoliciesSection returnPolicy={returnPolicy} shippingPolicy={shippingPolicy} privacyPolicy={privacyPolicy} />;
}
