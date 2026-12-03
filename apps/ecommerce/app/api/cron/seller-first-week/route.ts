import { logServerError } from "@workspace/db/log";
import { runSellerInsights } from "@/lib/seller-emails/seller-insights-run.server";

/**
 * The trial emails and the weekly store insights on their own (ROADMAP.md
 * F-113). This job was never scheduled on the Hetzner server, so since
 * 2026-12-03 (F-126) the hourly `seller-setup-reminders` job runs the same
 * batch. Kept for a run by hand; both running is safe. The path keeps its F-104 name.
 */

export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const backendUrl = process.env.BACKEND_API_URL;
  const apiSecret = process.env.INTERNAL_API_SECRET;
  if (!backendUrl || !apiSecret) {
    logServerError("email", "seller insights backend not configured");
    return Response.json({ error: "Email backend not configured" }, { status: 500 });
  }

  try {
    const summary = await runSellerInsights(backendUrl, apiSecret);
    console.info("[email] seller insights", summary);
    return Response.json(summary);
  } catch (error) {
    logServerError("email", "seller insights cron failed", {}, error);
    return Response.json({ error: "Seller insights cron failed" }, { status: 502 });
  }
}
