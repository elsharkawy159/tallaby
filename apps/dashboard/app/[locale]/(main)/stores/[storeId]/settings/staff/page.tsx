import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SettingsTabSkeleton } from "../settings.skeleton";
import { StaffData } from "./staff.data";
import { SettingsHeader } from "../settings-header";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("storeStaff");
  return { title: t("title"), description: t("description") };
}

/** Store settings › Team members (ROADMAP.md F-09c, F-196): who helps run this store, and what each person can do. Owner only. */
export default function StoreStaffPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <>
      <SettingsHeader page="staff" />
      <Suspense fallback={<SettingsTabSkeleton />}>
        <StaffContent params={params} />
      </Suspense>
    </>
  );
}

async function StaffContent({ params }: { params: Promise<{ storeId: string }> }) {
  return <StaffData storeId={(await params).storeId} />;
}
