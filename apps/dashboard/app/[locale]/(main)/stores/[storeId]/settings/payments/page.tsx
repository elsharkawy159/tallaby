import { Suspense } from "react";
import { SettingsTabSkeleton } from "../settings.skeleton";
import { parseStoreCurrency } from "@workspace/lib";
import { loadBillingState } from "@/lib/billing/billing-state.server";
import { parseStorePayments } from "@workspace/lib/payments/store-methods";
import { parseCodDeposit } from "@workspace/lib/orders/cod-deposit";
import { placeLabel } from "@workspace/lib/places";
import { getLocale } from "next-intl/server";
import { easykashCallbackUrl } from "@workspace/lib/payments/store-gateways";
import { getStoreGatewayOverview } from "@workspace/lib/payments/store-gateways/server";
import { TALLABY_PAY_DEFAULT_SETTINGS } from "@workspace/lib/tallaby-pay";
import { requireStore } from "@/lib/auth/require-seller.server";
import { loadStorePage } from "@/lib/stores/store-page.server";
import { readRenderSwitch as isSwitchOn } from "@/lib/stores/platform-switches.server";
import { StorePaymentsSettings } from "./payments.client";

export const instant = true;

export default function StorePaymentsPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <Suspense fallback={<SettingsTabSkeleton />}>
      <StorePaymentsPageContent params={params} />
    </Suspense>
  );
}

async function StorePaymentsPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadStorePage(storeId);
  const payments = parseStorePayments((store.settings as Record<string, unknown> | null)?.payments);
  // loadStorePage already handled access; this only reads the session seller.
  const { seller } = await requireStore(store.id);
  const [{ usdLive }, feeOnDelivery] = await Promise.all([loadBillingState(), isSwitchOn("fee_on_delivery")]);
  const gateways = (await getStoreGatewayOverview(seller.sellerId, store.id)) ?? {
    connected: null,
    webhooksReady: false,
    tallabyPay: { ...TALLABY_PAY_DEFAULT_SETTINGS },
  };

  const deposit = parseCodDeposit(store.settings);
  // The deposit place chips read before the place data loads in the browser.
  const locale = await getLocale();
  const depositPlaceLabels = Object.fromEntries((deposit?.places?.keys ?? []).map((key) => [key, placeLabel(key, locale)]));

  return <StorePaymentsSettings money={parseStoreCurrency(store.settings)} usdLive={usdLive} feeOnDelivery={feeOnDelivery} storeId={store.id} initial={payments} initialDeposit={deposit} depositPlaceLabels={depositPlaceLabels} gateways={gateways} easykashCallbackUrl={easykashCallbackUrl(seller.sellerId)} readOnly={store.status !== "active"} />;
}
