import { redirectStorelessPath } from "@/lib/navigation/storeless-redirect.server";

// Redirect page: reads the session and the URL and answers with a real HTTP redirect, which a streamed boundary would turn into a client-side one.
export const instant = false;

type Query = Record<string, string | string[] | undefined>;

/**
 * Reports moved under its store (F-145d): `/reports` → `/stores/<id>/insights/reports`.
 * The old `?store=<id>` picks the store when it is one of the seller's own (else the
 * sidebar's selected store) and is dropped; the rest of the query (`range`) is kept.
 * No store yet: My stores.
 */
export default async function LegacyReportsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { store, ...query } = await searchParams;
  const wanted = Array.isArray(store) ? store[0] : store;
  return redirectStorelessPath(["reports"], query, wanted ?? null);
}
