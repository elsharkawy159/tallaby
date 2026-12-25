import { Suspense } from "react";
import { OrderDetailData } from "./order-detail.data";
import { OrderDetailSkeleton } from "./order-detail.skeleton";

export const metadata = { title: "Order" };
export const instant = true;

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function OrderDetailPage({ params }: OrderDetailPageProps) {
  return (
    <Suspense fallback={<OrderDetailSkeleton />}>
      <OrderDetailContent params={params} />
    </Suspense>
  );
}

async function OrderDetailContent({ params }: OrderDetailPageProps) {
  const { id } = await params;

  return <OrderDetailData orderId={id} />;
}
