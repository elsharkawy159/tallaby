/**
 * Asks the backend for one bounded run of the store-offline WhatsApp message
 * to sellers (ROADMAP.md F-138). The backend caps, dedupes (once per seller,
 * ever) and keeps to Cairo daytime, so calling it twice never sends twice.
 * Returns counts only.
 */
export async function runSellerStoreOfflineWhatsApp(backendUrl: string, apiSecret: string): Promise<unknown> {
  const response = await fetch(`${backendUrl.replace(/\/+$/, "")}/api/whatsapp/seller-store-offline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiSecret}` },
    signal: AbortSignal.timeout(50_000),
  });
  if (!response.ok) throw new Error(`WhatsApp backend returned ${response.status}`);
  return response.json();
}
