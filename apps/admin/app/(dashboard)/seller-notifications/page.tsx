import { Suspense } from "react";
import { validateAdminAccess } from "@/lib/auth/admin-auth";
import { AdminPage, EmptyState, PageSkeleton, Panel } from "@/components/admin-ui";
import { SellerNotificationsForm } from "./seller-notifications.client";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/seller-notifications");
export const instant = true;

/**
 * Admin › Seller notifications (owner request 2026-11-15): one message to a
 * group of sellers, from a ready template or written by hand. Same bell row
 * and push as the one-seller "Send notification" dialog on a seller's page.
 */
export default function SellerNotificationsPage() {
  return (
    <AdminPage
      title={menuPage("/seller-notifications").title}
      description="Send one message to a group of sellers, or to one seller you find by name or domain. It appears in their dashboard bell and as a phone or browser alert, exactly as written, so pick the language your sellers read (usually Arabic). Every send is in each seller's audit tab."
    >
      <Suspense fallback={<PageSkeleton kind="form" />}>
        <SellerNotificationsData />
      </Suspense>
    </AdminPage>
  );
}

/** The form only renders after the permission check (canManageUsers). */
async function SellerNotificationsData() {
  try {
    await validateAdminAccess("canManageUsers");
  } catch {
    return (
      <Panel>
        <EmptyState title="You don't have permission to send messages." />
      </Panel>
    );
  }
  return <SellerNotificationsForm />;
}
