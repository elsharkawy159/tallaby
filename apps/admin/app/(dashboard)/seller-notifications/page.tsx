import { Suspense } from "react";
import { validateAdminAccess } from "@/lib/auth/admin-auth";
import { FormSkeleton } from "@/app/(dashboard)/_components/skeletons/page-skeletons";
import { SellerNotificationsForm } from "./seller-notifications.client";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/seller-notifications");
export const instant = true;

/**
 * Admin › Seller notifications (owner request 2026-11-15): one message to a
 * group of sellers, from a ready template or written by hand. Same bell row
 * and push as the one-seller "Send notification" dialog on a seller's page.
 */
export default function SellerNotificationsPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Messages</h1>
        <p className="text-sm text-muted-foreground">
          Send one message to a group of sellers, or to one seller you find by name or domain. It appears in their dashboard bell and as a phone or browser alert,
          exactly as written, so pick the language your sellers read (usually Arabic). Every send is logged in each
          seller&apos;s audit tab.
        </p>
      </div>
      <Suspense fallback={<FormSkeleton fields={4} />}>
        <SellerNotificationsData />
      </Suspense>
    </div>
  );
}

/** The form only renders after the permission check (canManageUsers). */
async function SellerNotificationsData() {
  await validateAdminAccess("canManageUsers");
  return <SellerNotificationsForm />;
}
