import { Suspense } from "react";
import { OrderDetailSkeleton } from "../order-detail.skeleton";
import { OrderEditData } from "./order-edit.data";

export const metadata = { title: "Edit order" };
export const instant = true;

interface OrderEditPageProps {
  params: Promise<{ id: string }>;
}

export default function OrderEditPage({ params }: OrderEditPageProps) {
  return (
    <Suspense fallback={<OrderDetailSkeleton />}>
      <OrderEditContent params={params} />
    </Suspense>
  );
}

async function OrderEditContent({ params }: OrderEditPageProps) {
  const { id } = await params;

  return <OrderEditData orderId={id} />;
}
