/**
 * Asks the backend for one bounded run of the trial and weekly seller emails
 * (ROADMAP.md F-113, F-126). Every email is claimed once, so calling it from
 * two jobs never sends one twice. Returns counts only.
 */
export async function runSellerInsights(backendUrl: string, apiSecret: string): Promise<unknown> {
  const response = await fetch(`${backendUrl.replace(/\/+$/, "")}/api/emails/seller-insights`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiSecret}` },
    signal: AbortSignal.timeout(50_000),
  });
  if (!response.ok) throw new Error(`Email backend returned ${response.status}`);
  return response.json();
}
