import { Suspense } from "react";
import type { Metadata } from "next";
import { OrderConfirmationData } from "./_components/order-confirmation.data";
import { OrderConfirmationSkeleton } from "./_components/order-confirmation.skeleton";
import { generateNoIndexMetadata } from "@/lib/metadata";
import { HostStoreTracking } from "@/components/storefront/host-store-tracking";

export const metadata: Metadata = generateNoIndexMetadata();

type OrderConfirmationPageProps = {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ review?: string; access?: string }>;
};

/** The shopper's own order: never cached; the URL and the order stream in behind the skeleton. */
export default function OrderConfirmationPage({ params, searchParams }: OrderConfirmationPageProps) {
  return (
    <div className="py-4 md:py-8">
      <Suspense fallback={<OrderConfirmationSkeleton />}>
        <OrderConfirmation params={params} searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={null}>
        <HostStoreTracking />
      </Suspense>
    </div>
  );
}

async function OrderConfirmation({ params, searchParams }: OrderConfirmationPageProps) {
  const [{ orderId }, { review: autoExpandReviewItemId, access: accessToken }] = await Promise.all([params, searchParams]);
  return (
    <OrderConfirmationData orderId={orderId} accessToken={accessToken} autoExpandReviewItemId={autoExpandReviewItemId} />
  );
}
