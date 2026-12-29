import { Suspense } from "react";
import { SettingsTabSkeleton } from "../settings.skeleton";
import { getSellerProfile } from "@/lib/sellers/seller-profile.server";
import { loadStorePageAccess } from "@/lib/stores/store-page.server";
import { ContactSettingsForm } from "./contact.client";
import { SettingsHeader } from "../settings-header";

export const instant = true;

/**
 * Store settings › Business & contact (moved from /settings, owner 2026-11-27):
 * the seller account's business name and support email and phone. The store is
 * checked first (a foreign or deleted store is a 404); only these three fields
 * reach the browser.
 */
export default function StoreContactPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <>
      <SettingsHeader page="contact" />
      <Suspense fallback={<SettingsTabSkeleton />}>
        <StoreContactPageContent params={params} />
      </Suspense>
    </>
  );
}

async function StoreContactPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  await loadStorePageAccess(storeId);
  const profile = await getSellerProfile();
  if (!profile.success || !profile.data) throw new Error("Failed to load the seller's contact details");
  const { businessName, supportEmail, supportPhone } = profile.data;

  return <ContactSettingsForm initial={{ businessName, supportEmail, supportPhone }} />;
}
