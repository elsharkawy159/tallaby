import { type NextRequest, NextResponse } from "next/server";
import { logServerError } from "@workspace/db/log";

export const maxDuration = 300;

/**
 * Every ten minutes: the paid cart reminders of the stores that added the
 * WhatsApp or the email app (ROADMAP.md F-158). The backend plans, sends and
 * charges them; it keeps to 10:00 to 21:00 Cairo and to each store's limits, so
 * a doubled run never reminds twice. Counts only.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const backendUrl = process.env.BACKEND_API_URL?.replace(/\/+$/, "");
  const apiSecret = process.env.INTERNAL_API_SECRET;
  if (!backendUrl || !apiSecret) {
    logServerError("email", "cart reminders not configured (BACKEND_API_URL or INTERNAL_API_SECRET missing)");
    return NextResponse.json({ error: "Backend not configured" }, { status: 500 });
  }

  try {
    const response = await fetch(`${backendUrl}/api/cart-reminders/run`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiSecret}` },
      signal: AbortSignal.timeout(280_000),
    });
    if (!response.ok) throw new Error(`backend returned ${response.status}`);
    return NextResponse.json(await response.json());
  } catch (error) {
    logServerError("email", "cart reminders run failed", {}, error);
    return NextResponse.json({ error: "Cart reminders run failed" }, { status: 500 });
  }
}
