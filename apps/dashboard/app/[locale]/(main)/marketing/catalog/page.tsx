import { redirectStorelessPath } from "@/lib/navigation/storeless-redirect.server";

// Redirect page: reads the session and the URL and answers with a real HTTP redirect, which a streamed boundary would turn into a client-side one.
export const instant = false;

/**
 * Share catalog: `/marketing/catalog` → `/stores/<id>/marketing/catalog`, moved under its store (F-145d), for the sidebar's selected store, query kept.
 * Emails, bell rows and bookmarks still link here. No store yet: My stores.
 */
export default async function LegacyCatalogSharePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return redirectStorelessPath(["marketing", "catalog"], await searchParams);
}
