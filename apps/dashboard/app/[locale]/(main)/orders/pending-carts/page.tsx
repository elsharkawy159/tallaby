import { redirectStorelessPath } from "@/lib/navigation/storeless-redirect.server";

// Redirect page: reads the session and the URL and answers with a real HTTP redirect, which a streamed boundary would turn into a client-side one.
export const instant = false;

/**
 * Pending carts moved under its store (F-145d): `/orders/pending-carts` → `/stores/<id>/orders/pending-carts`. Emails, push, bell rows and
 * bookmarks still link here, so this opens the same page of the sidebar's selected
 * store with the full query kept (`/orders?order=<id>` keeps opening the order).
 * No store yet: My stores.
 */
export default async function LegacyPendingCartsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return redirectStorelessPath(["orders", "pending-carts"], await searchParams);
}
