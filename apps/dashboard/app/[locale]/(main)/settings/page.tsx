import { redirectStorelessPath } from "@/lib/navigation/storeless-redirect.server";

// Redirect page: reads the session and the URL and answers with a real HTTP redirect, which a streamed boundary would turn into a client-side one.
export const instant = false;

/**
 * The old account settings page (owner, 2026-11-27): there is one settings
 * area now, the store's. `/settings` opens Store settings of the sidebar's
 * selected store (no store yet: My stores). Policies, contact and phone
 * alerts are pages of that menu; an old `/settings#policies` link keeps its
 * hash and the menu sends it on (store-settings-tabs.client.tsx).
 */
export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return redirectStorelessPath(["stores", "settings"], await searchParams);
}
