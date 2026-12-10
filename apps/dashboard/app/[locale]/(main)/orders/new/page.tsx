import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { OrdersLocked } from "@/components/orders/orders-locked";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { currentOrderLock, requireSeller } from "@/lib/auth/require-seller.server";
import { loadStoreMoney } from "@/lib/stores/account-money.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { readRenderSwitch as isSwitchOn } from "@/lib/stores/platform-switches.server";
import { PageSkeleton } from "../../_components/page.skeletons";
import { ManualOrderForm } from "./manual-order.client";
import { TutorialVideoButton } from "@/components/tutorials/tutorial-video-button.client";

export const instant = true;

/**
 * Orders › Create order (ROADMAP.md F-05) in the sidebar's selected store
 * (stores are separate, owner 2026-11-29; an old `?store=` link is ignored).
 * The selection only picks the form: the form sends that explicit storeId and
 * the action re-checks it against the session's seller (rule 5).
 */
export default function NewManualOrderPage() {
  return (
    <Suspense fallback={<PageSkeleton narrow rows={4} />}>
      <NewManualOrderContent />
    </Suspense>
  );
}

async function NewManualOrderContent() {
  const lock = await currentOrderLock();
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;

  const [seller, { stores, selected: store }, t, feeOnDelivery] = await Promise.all([
    requireSeller(),
    getSellerStores(),
    getTranslations("manualOrder"),
    // The fee waits for delivery (or 14 days) while this is on (owner, 2026-11-26).
    isSwitchOn("fee_on_delivery"),
  ]);
  const storeMoney = stores.length > 0 ? await loadStoreMoney(seller.sellerId) : {};

  return (
    <PageContainer narrow>
      <PageHeader
        title={t("title")}
        description={store ? t("subtitle", { store: store.name }) : t("chooseStore")}
        actions={<TutorialVideoButton video="T-18" />}
      />
      {store ? (
        <ManualOrderForm key={store.id} money={storeMoney[store.id]} storeId={store.id} storeName={store.name} feeOnDelivery={feeOnDelivery} />
      ) : null}
    </PageContainer>
  );
}
