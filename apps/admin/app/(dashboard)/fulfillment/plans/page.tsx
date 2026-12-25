import { Suspense } from "react";
import { FormSkeleton } from "@/app/(dashboard)/_components/skeletons/page-skeletons";
import { getFulfillmentPlans } from "../fulfillment.server";
import { PlansClient } from "./plans.client";

export const metadata = { title: "Fulfillment plans" };
export const instant = true;

export default function FulfillmentPlansPage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <FulfillmentPlansContent />
    </Suspense>
  );
}

async function FulfillmentPlansContent() {
  const plans = await getFulfillmentPlans();
  return <PlansClient plans={plans} />;
}
