import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin-ui";
import { OrderDetailData } from "./order-detail.data";

export const metadata = { title: "Order" };
export const instant = true;

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function OrderDetailPage({ params }: OrderDetailPageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="detail" />}>
      <OrderDetailContent params={params} />
    </Suspense>
  );
}

async function OrderDetailContent({ params }: OrderDetailPageProps) {
  const { id } = await params;
  return <OrderDetailData orderId={id} />;
}
