import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin-ui";
import { CustomerProfileData } from "./customer-profile.data";

export const metadata = { title: "Customer" };
export const instant = true;

interface CustomerProfilePageProps {
  params: Promise<{ id: string }>;
}

export default function CustomerProfilePage({ params }: CustomerProfilePageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="detail" />}>
      <CustomerProfileContent params={params} />
    </Suspense>
  );
}

async function CustomerProfileContent({ params }: CustomerProfilePageProps) {
  const { id } = await params;
  return <CustomerProfileData customerId={id} />;
}
