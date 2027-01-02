import { Suspense } from "react";
import { AdminPage, PageSkeleton } from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { getVapidPublicKey } from "@/lib/push/admin-push.server";
import { menuPage, pageMetadata } from "../../_components/layout/sidebar.config";
import { PushSettings } from "./push-settings.client";

export const metadata = pageMetadata("/notifications/settings");
export const instant = true;

/** Alerts on this device: turn them on, test them, choose what they are about (ROADMAP.md F-215i). */
export default function NotificationSettingsPage() {
  return (
    <AdminPage
      title={menuPage("/notifications/settings").title}
      description="Turn on alerts on this device and choose what they are about. Each phone or computer has its own choices."
      width="narrow"
    >
      <Suspense fallback={<PageSkeleton />}>
        <Settings />
      </Suspense>
    </AdminPage>
  );
}

/** Reading the admin first keeps the key out of the prerendered page: it comes from the server's environment. */
async function Settings() {
  await getCurrentAdminUser();
  return <PushSettings publicKey={getVapidPublicKey()} />;
}
