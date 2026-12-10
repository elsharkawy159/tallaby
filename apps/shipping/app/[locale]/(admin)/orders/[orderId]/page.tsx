import { Suspense } from "react";

import { OrderDetailData } from "./order-detail.data";
import { OrderDetailSkeleton } from "./order-detail.skeleton";

export const instant = true;

interface OrderDetailPageProps {
  params: Promise<{ orderId: string }>;
}

export default function OrderDetailPage({ params }: OrderDetailPageProps) {
  return (
    <Suspense fallback={<OrderDetailSkeleton />}>
      <OrderDetailContent params={params} />
    </Suspense>
  );
}

async function OrderDetailContent({ params }: OrderDetailPageProps) {
  const { orderId } = await params;

  return <OrderDetailData orderId={orderId} />;
}
