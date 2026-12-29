import { Suspense } from "react";
import { SettingsTabSkeleton } from "../settings.skeleton";
import { parseAutoOpenCart, parseStoreCheckoutForm, parseStoreThankYou } from "@workspace/lib/stores/checkout-form";
import { parseStoreCurrency } from "@workspace/lib";
import { parseStoreMinOrder } from "@workspace/lib/stores/min-order";
import { storeUrl } from "@workspace/lib/storefront";
import { loadStoreSettingsPage } from "@/lib/stores/store-page.server";
import { StoreCheckoutSettingsForm } from "./checkout-settings.client";
import { SettingsHeader } from "../settings-header";

export const instant = true;

/** Store settings › Checkout (ROADMAP.md F-25, F-13b): minimum order, extra checkout fields and the thank-you page. */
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
  const readOnly = store.status !== "active";

  // The cross-sell switch moved to Marketing tools › Cross-selling (an App Center app, owner 2026-11-27).
  return (
    <div className="flex flex-col gap-4">
      <StoreCheckoutSettingsForm
        storeId={store.id}
        siteUrl={storeUrl(store.subdomain, null)}
        money={parseStoreCurrency(store.settings)}
        initialMinOrder={parseStoreMinOrder(store.settings)}
        initial={{ autoOpenCart: parseAutoOpenCart(store.settings), checkoutForm: parseStoreCheckoutForm(store.settings), thankYou: parseStoreThankYou(store.settings) }}
        hasWhatsapp={Boolean(contact.whatsapp || contact.phone)}
        readOnly={readOnly}
      />
    </div>
  );
}
