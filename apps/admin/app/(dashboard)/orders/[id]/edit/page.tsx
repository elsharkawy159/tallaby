import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin-ui";
import { OrderEditData } from "./order-edit.data";

export const metadata = { title: "Edit order" };
export const instant = true;

interface OrderEditPageProps {
  params: Promise<{ id: string }>;
}

export default function OrderEditPage({ params }: OrderEditPageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="detail" />}>
      <OrderEditContent params={params} />
    </Suspense>
  );
}

async function OrderEditContent({ params }: OrderEditPageProps) {
  const { id } = await params;
  return <OrderEditData orderId={id} />;
}
