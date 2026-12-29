import { Suspense } from "react";
import { SettingsTabSkeleton } from "../settings.skeleton";
import { parseAutoOpenCart, parseStoreCheckoutForm, parseStoreThankYou } from "@workspace/lib/stores/checkout-form";
import { parseStoreCheckoutPage } from "@workspace/lib/stores/checkout-page";
import { loadGovernorateNeed } from "@workspace/lib/stores/checkout-rules/server";
import { parseStoreFulfillment } from "@workspace/lib/stores/fulfillment-options";
import { parseStoreCurrency } from "@workspace/lib";
import { parseStoreMinOrder } from "@workspace/lib/stores/min-order";
import { storeUrl } from "@workspace/lib/storefront";
import { loadStoreSettingsPage } from "@/lib/stores/store-page.server";
import { StoreCheckoutSettingsForm } from "./checkout-settings.client";
import { SettingsHeader } from "../settings-header";

export const instant = true;

/** Store settings › Checkout (ROADMAP.md F-25, F-13b, F-194): order rules, ways to get an order, the form, the look and the thank-you page. */
export default function StoreCheckoutSettingsPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <>
      <SettingsHeader page="checkout" />
      <Suspense fallback={<SettingsTabSkeleton />}>
        <StoreCheckoutSettingsPageContent params={params} />
      </Suspense>
    </>
  );
}

async function StoreCheckoutSettingsPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const { store } = await loadStoreSettingsPage(storeId, "store.settings");
  const contact = (store.contact ?? {}) as { whatsapp?: string; phone?: string };

  return (
    <StoreCheckoutSettingsForm
      storeId={store.id}
      siteUrl={storeUrl(store.subdomain, null)}
      money={parseStoreCurrency(store.settings)}
      initialMinOrder={parseStoreMinOrder(store.settings)}
      initial={{
        autoOpenCart: parseAutoOpenCart(store.settings),
        checkoutForm: parseStoreCheckoutForm(store.settings),
        checkoutPage: parseStoreCheckoutPage(store.settings),
        fulfillment: parseStoreFulfillment(store.settings),
        thankYou: parseStoreThankYou(store.settings),
      }}
      governorateNeed={await loadGovernorateNeed(store.id, store.settings)}
      hasWhatsapp={Boolean(contact.whatsapp || contact.phone)}
      readOnly={store.status !== "active"}
    />
  );
}
