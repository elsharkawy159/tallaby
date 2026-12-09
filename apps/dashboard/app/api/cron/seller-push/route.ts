import { type NextRequest, NextResponse } from "next/server";
import { logServerError } from "@workspace/db/log";
import { dispatchSellerPushes } from "@/lib/push/push-alerts.server";

export const maxDuration = 60;

/**
 * Seller push alerts dispatcher (ROADMAP.md F-06, 0124). Called by:
 *   - the AFTER INSERT trigger on seller_notifications (0206, pg_net; POST);
 *   - the every-minute Coolify scheduled task (GET), as a safety net.
 * The cron sends `Authorization: Bearer <CRON_SECRET>`; the database trigger
 * (0206, pg_net) sends `SELLER_PUSH_DISPATCH_SECRET` from Vault, so the cron
 * secret never has to be copied into the database. The request body is
 * ignored: each run claims the recent unpushed rows itself (pushed_at,
 * FOR UPDATE SKIP LOCKED), so repeated or parallel calls never double-send.
 */
async function run(request: NextRequest) {
  const dispatchSecret = process.env.SELLER_PUSH_DISPATCH_SECRET?.trim();
  const accepted = [process.env.CRON_SECRET, dispatchSecret && dispatchSecret.length >= 32 ? dispatchSecret : undefined].filter(
    (value): value is string => Boolean(value),
  );
  const header = request.headers.get("authorization");
  if (accepted.length === 0 || !accepted.some((value) => header === `Bearer ${value}`)) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    return NextResponse.json(await dispatchSellerPushes());
  } catch (error) {
    logServerError("integration", "seller push dispatch failed", {}, error);
    return NextResponse.json({ error: "Dispatch failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
