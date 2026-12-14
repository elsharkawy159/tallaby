import { redirectStorelessPath } from "@/lib/navigation/storeless-redirect.server";

// Redirect page: reads the session and the URL and answers with a real HTTP redirect, which a streamed boundary would turn into a client-side one.
export const instant = false;

type Query = Record<string, string | string[] | undefined>;

/**
 * Account statements was merged into the store's Insights › Reports (owner, 2026-12-14):
 * `/financial` → `/stores/<selected store>/insights/reports`, query kept. Sales by payment
 * method moved there; the wallet is on /wallet and its ledger on /wallet/transactions.
 * No store yet: My stores. `/financial/top-up` keeps its own redirect page (old Kashier returns).
 */
export default async function LegacyFinancialPage({ searchParams }: { searchParams: Promise<Query> }) {
  return redirectStorelessPath(["financial"], await searchParams);
}
