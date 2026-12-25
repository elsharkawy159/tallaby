/** The backend finishes a send the caller stopped waiting for. */
const EMAIL_POST_TIMEOUT_MS = 5_000;
/** For a caller that tells the seller whether it went out: a wrong "failed" makes them send a new link, which ends the first. */
export const CONFIRMED_EMAIL_TIMEOUT_MS = 20_000;

/**
 * Asks the Hono backend to email the buyer their download links
 * (`/api/emails/digital-delivery`). Only ids travel: the backend reads the
 * links, the address (an order's own email, else the account's real one),
 * the language and the store from the database. Best-effort: a failure here
 * never undoes fulfillment, so errors are logged, not thrown.
 */
export async function sendDigitalDeliveryEmail(params: {
  orderId: string;
  /** digital_orders rows of that order to include (one link per order line). */
  digitalOrderIds: string[];
}, timeoutMs = EMAIL_POST_TIMEOUT_MS): Promise<{ success: boolean; error?: string }> {
  const backendUrl = process.env.BACKEND_API_URL;
  const apiSecret = process.env.INTERNAL_API_SECRET;

  if (!backendUrl || !apiSecret) {
    console.error(
      "sendDigitalDeliveryEmail: BACKEND_API_URL or INTERNAL_API_SECRET not configured; skipping email"
    );
    return { success: false, error: "Email backend not configured" };
  }
  if (params.digitalOrderIds.length === 0) return { success: true };

  try {
    const res = await fetch(`${backendUrl}/api/emails/digital-delivery`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiSecret}`,
      },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error("sendDigitalDeliveryEmail: backend returned error:", res.status, body);
      return { success: false, error: `Backend error ${res.status}` };
    }

    return { success: true };
  } catch (error) {
    console.error("sendDigitalDeliveryEmail: failed to reach backend:", error);
    return { success: false, error: "Failed to reach email backend" };
  }
}
