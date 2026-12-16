import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { OrdersLocked, StaffOrdersLocked } from "@/components/orders/orders-locked";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { loadOrderLock } from "@/lib/auth/require-seller.server";
import { loadStoreMoney } from "@/lib/stores/account-money.server";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { readRenderSwitch as isSwitchOn } from "@/lib/stores/platform-switches.server";
import { PageSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { ManualOrderForm } from "@/app/[locale]/(main)/orders/new/manual-order.client";
import { TutorialVideoButton } from "@/components/tutorials/tutorial-video-button.client";

export const instant = true;

type Props = { params: Promise<{ storeId: string }> };

/**
 * Orders › Create order (ROADMAP.md F-05) in the store in the address (F-145d;
 * an old `?store=` link is ignored). The form sends that explicit storeId and
 * the action re-checks it against the session's seller or staff role (rule 5, F-09d).
 */
export default function StoreNewManualOrderPage({ params }: Props) {
  return (
    <Suspense fallback={<PageSkeleton narrow rows={4} />}>
      <NewManualOrderContent params={params} />
    </Suspense>
  );
}

async function NewManualOrderContent({ params }: Props) {
  // The owner, or staff whose role has orders.manage (F-09d); a missing, deleted or foreign store is a 404 (rule 5).
  // `seller` is the owner's account.
  const { actor, seller, store } = await loadStorePageAccessFor((await params).storeId, "orders.manage");
  const lock = await loadOrderLock(seller.sellerId);
  if (lock.ordersLocked) return actor.kind === "staff" ? <StaffOrdersLocked /> : <OrdersLocked lock={lock} />;

  const [t, feeOnDelivery] = await Promise.all([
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
