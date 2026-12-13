import { redirectStorelessPath } from "@/lib/navigation/storeless-redirect.server";

// Redirect page: reads the session and the URL and answers with a real HTTP redirect, which a streamed boundary would turn into a client-side one.
export const instant = false;

/**
 * Coupons moved under its store (F-145d): `/coupons` → `/stores/<id>/coupons`, for the
 * sidebar's selected store, query kept. No store yet: My stores.
 */
export default async function LegacyCouponsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return redirectStorelessPath(["coupons"], await searchParams);
}
