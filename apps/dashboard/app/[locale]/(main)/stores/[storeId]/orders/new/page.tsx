import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { OrdersLocked } from "@/components/orders/orders-locked";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { currentOrderLock, requireSeller } from "@/lib/auth/require-seller.server";
import { loadStoreMoney } from "@/lib/stores/account-money.server";
import { loadStorePageAccess } from "@/lib/stores/store-page.server";
import { readRenderSwitch as isSwitchOn } from "@/lib/stores/platform-switches.server";
import { PageSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { ManualOrderForm } from "@/app/[locale]/(main)/orders/new/manual-order.client";
import { TutorialVideoButton } from "@/components/tutorials/tutorial-video-button.client";

export const instant = true;

type Props = { params: Promise<{ storeId: string }> };

/**
 * Orders › Create order (ROADMAP.md F-05) in the store in the address (F-145d;
 * an old `?store=` link is ignored). The form sends that explicit storeId and
 * the action re-checks it against the session's seller (rule 5).
 */
export default function StoreNewManualOrderPage({ params }: Props) {
  return (
    <Suspense fallback={<PageSkeleton narrow rows={4} />}>
      <NewManualOrderContent params={params} />
    </Suspense>
  );
}

async function NewManualOrderContent({ params }: Props) {
  // A missing, deleted or foreign store is a 404 (rule 5).
  const store = await loadStorePageAccess((await params).storeId);
  const lock = await currentOrderLock();
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;

  const [seller, t, feeOnDelivery] = await Promise.all([
    requireSeller(),
    getTranslations("manualOrder"),
    // The fee waits for delivery (or 14 days) while this is on (owner, 2026-11-26).
    isSwitchOn("fee_on_delivery"),
  ]);
  const storeMoney = await loadStoreMoney(seller.sellerId);

  return (
    <PageContainer narrow>
      <PageHeader
        title={t("title")}
        description={t("subtitle", { store: store.name })}
        actions={<TutorialVideoButton video="T-18" />}
      />
      <ManualOrderForm key={store.id} money={storeMoney[store.id]} storeId={store.id} storeName={store.name} feeOnDelivery={feeOnDelivery} />
    </PageContainer>
  );
}
