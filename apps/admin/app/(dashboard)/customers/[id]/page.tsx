import { Suspense } from "react";
import { CustomerProfileData } from "./customer-profile.data";
import { CustomerProfileSkeleton } from "./customer-profile.skeleton";
import type { CustomerProfilePageProps } from "./customer-profile.types";

export const metadata = { title: "Customer" };
export const instant = true;

export default function CustomerProfilePage({
  params,
}: CustomerProfilePageProps) {
  return (
    <Suspense fallback={<CustomerProfileSkeleton />}>
      <CustomerProfilePageContent params={params} />
    </Suspense>
  );
}

async function CustomerProfilePageContent({
  params,
}: CustomerProfilePageProps) {
  const { id } = await params;

  return <CustomerProfileData customerId={id} />;
}
