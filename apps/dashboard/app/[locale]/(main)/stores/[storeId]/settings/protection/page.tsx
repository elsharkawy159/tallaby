import { Suspense } from "react";
import { SettingsTabSkeleton } from "../settings.skeleton";
import { listStoreBlockedPhones } from "@workspace/lib/stores/blocked-phones/server";
import { parseStoreOrderCountries, storeSellingCountries } from "@workspace/lib/stores/order-countries";
import { db, eq, storeShippingZones } from "@workspace/db";
import { loadStoreSettingsPage } from "@/lib/stores/store-page.server";
import { parseOrderConfirmLocale, parseOrderConfirmTemplate } from "../../../../orders/order-confirm.lib";
import { BlockedCustomersSettings } from "./protection.client";
import { OrderConfirmTemplateSettings } from "./order-confirm-template.client";
import { StoreOrderCountriesSettings } from "./order-countries.client";
import { SettingsHeader } from "../settings-header";

export const instant = true;

/** Store settings › Order protection (ROADMAP.md F-02): WhatsApp confirm message, phone blocklist, orders from my country only (F-115 A5). */
export default function StoreOrderProtectionPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <>
      <SettingsHeader page="protection" />
      <Suspense fallback={<SettingsTabSkeleton />}>
        <StoreOrderProtectionPageContent params={params} />
      </Suspense>
    </>
  );
}

async function StoreOrderProtectionPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const { store } = await loadStoreSettingsPage(storeId, "store.settings");
  // The store was checked against the session by loadStorePage; zones are read by its id.
  const [rows, zones] = await Promise.all([
    listStoreBlockedPhones(store.id),
    db.select({ places: storeShippingZones.places, enabled: storeShippingZones.enabled }).from(storeShippingZones).where(eq(storeShippingZones.storeId, store.id)),
  ]);
  const readOnly = store.status !== "active";

  return (
    <div className="flex flex-col gap-4">
      <OrderConfirmTemplateSettings
        storeId={store.id}
        storeName={store.name}
        storeLocale={store.defaultLocale === "en" ? "en" : "ar"}
        initialLocale={parseOrderConfirmLocale(store.settings)}
        initial={parseOrderConfirmTemplate(store.settings)}
        readOnly={readOnly}
      />
      <BlockedCustomersSettings storeId={store.id} initial={rows} readOnly={readOnly} />
      <StoreOrderCountriesSettings
        storeId={store.id}
        initial={parseStoreOrderCountries(store.settings).enabled}
        countries={storeSellingCountries(zones)}
        readOnly={readOnly}
      />
    </div>
  );
}
