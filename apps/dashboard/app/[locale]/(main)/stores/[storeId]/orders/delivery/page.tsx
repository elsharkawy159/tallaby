import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import { loadOrderLock } from "@/lib/auth/require-seller.server";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { OrdersLocked, StaffOrdersLocked } from "@/components/orders/orders-locked";
import { PageContainer } from "@/components/seller-ui";
import { ShippingData } from "@/app/[locale]/(main)/orders/delivery/shipping.data";
import { ShippingSkeleton } from "@/app/[locale]/(main)/orders/delivery/shipping.skeleton";

export const instant = true;

type Props = { params: Promise<{ storeId: string }> };

/** Orders › Delivery tracking of this store (F-145d). */
export default function StoreDeliveryPage({ params }: Props) {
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
  // The owner, or staff whose role has orders.view (F-09d); a missing, deleted or foreign store is a 404 (rule 5).
  const { actor, seller, store } = await loadStorePageAccessFor((await params).storeId, "orders.view");
  // The OWNER's lock (seller is the owner's account): staff never see the wallet top-up screen.
  const lock = await loadOrderLock(seller.sellerId);
  if (lock.ordersLocked) return actor.kind === "staff" ? <StaffOrdersLocked /> : <OrdersLocked lock={lock} />;
  return (
    <AccessProvider permissions={actor.permissions}>
      <PageContainer>
        <Suspense fallback={<ShippingSkeleton />}>
          <ShippingData storeId={store.id} />
        </Suspense>
      </PageContainer>
    </AccessProvider>
  );
}
