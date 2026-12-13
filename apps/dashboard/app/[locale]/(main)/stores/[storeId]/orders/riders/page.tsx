import { Suspense } from "react";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { loadStorePageAccess } from "@/lib/stores/store-page.server";
import { OrdersLocked } from "@/components/orders/orders-locked";
import { PageContainer } from "@/components/seller-ui";
import { ShippingData } from "@/app/[locale]/(main)/orders/delivery/shipping.data";
import { ShippingSkeleton } from "@/app/[locale]/(main)/orders/delivery/shipping.skeleton";

export const instant = true;

type Props = { params: Promise<{ storeId: string }> };

/** Riders (PLAN.md §7.2, P3-06): the delivery workspace of this store opened on its riders view (F-145d). */
export default function StoreRidersPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <ShippingSkeleton />
        </PageContainer>
      }
    >
      <DeliveryContent params={params} />
    </Suspense>
  );
}

async function DeliveryContent({ params }: Props) {
  // A missing, deleted or foreign store is a 404 (rule 5).
  const store = await loadStorePageAccess((await params).storeId);
  const lock = await currentOrderLock();
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;
  return (
    <PageContainer>
      <Suspense fallback={<ShippingSkeleton />}>
        <ShippingData storeId={store.id} view="riders" />
      </Suspense>
    </PageContainer>
  );
}
