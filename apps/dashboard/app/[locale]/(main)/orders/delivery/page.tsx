import { Suspense } from "react";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { OrdersLocked } from "@/components/orders/orders-locked";
import { PageContainer } from "@/components/seller-ui";
import { ShippingData } from "./shipping.data";
import { ShippingSkeleton } from "./shipping.skeleton";

export const instant = true;

export default function ShippingPage() {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <ShippingSkeleton />
        </PageContainer>
      }
    >
      <ShippingContent />
    </Suspense>
  );
}

async function ShippingContent() {
  const lock = await currentOrderLock();
  if (lock.ordersLocked) return <OrdersLocked lock={lock} />;
  return (
    <PageContainer>
      <Suspense fallback={<ShippingSkeleton />}>
        <ShippingData />
      </Suspense>
    </PageContainer>
  );
}
