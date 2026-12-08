import { type NextRequest, NextResponse } from "next/server";
import { logServerError } from "@workspace/db/log";
import { SELLER_REMINDERS_DAILY_CAP } from "@workspace/lib/emails/seller-insights";
import { countSellerRemindersToday } from "@workspace/lib/emails/seller-insights/server";
import { SETUP_REMINDER_DAILY_CAP, runSetupReminders } from "@workspace/lib/sellers";
import { countSetupRemindersSentToday, loadSetupReminderSellers } from "@workspace/lib/sellers/setup-reminders/server";
import { runSellerInsights } from "@/lib/seller-emails/seller-insights-run.server";
import { runSellerStoreOfflineWhatsApp } from "@/lib/seller-emails/seller-store-offline-whatsapp-run.server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Hourly: every seller reminder email. First the trial and weekly emails, sent
 * by the backend in one batch (ROADMAP.md F-113, F-126), because "your store
 * goes offline" can't wait; then the store setup reminders (F-94, 0170). Sellers
 * whose store isn't set up get `day1` after 24 hours and, unless they have the
 * 3-day trial, `day7` after 7 days, one email per seller per run, oldest due
 * first, within the run's cap, the setup cap and what's left of the day's shared
 * cap; the rest go next run. The backend re-checks and claims each one, so a
 * doubled or retried run never sends twice. A failure of one part doesn't stop
 * the other. Logs counts only.
 *
 * Between the two, one best-effort step asks the backend to queue the
 * store-offline WhatsApp message to sellers (F-138; once per seller, capped
 * per run and per day, Cairo daytime only). Its failure never stops the emails.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const backendUrl = process.env.BACKEND_API_URL;
  const apiSecret = process.env.INTERNAL_API_SECRET;
  if (!backendUrl || !apiSecret) {
    logServerError("email", "setup reminders not configured (BACKEND_API_URL or INTERNAL_API_SECRET missing)");
    return NextResponse.json({ error: "Email backend not configured" }, { status: 500 });
  }

  let insights: unknown;
  try {
    insights = await runSellerInsights(backendUrl, apiSecret);
    console.info("[email] seller insights", insights);
  } catch (error) {
    logServerError("email", "seller insights run failed", {}, error);
    insights = { error: true };
  }

  let whatsapp: unknown;
  try {
    whatsapp = await runSellerStoreOfflineWhatsApp(backendUrl, apiSecret);
    console.info("[whatsapp] seller store-offline", whatsapp);
  } catch (error) {
    logServerError("email", "seller store-offline WhatsApp run failed", {}, error);
    whatsapp = { error: true };
  }

  try {
    const [setupToday, remindersToday] = await Promise.all([countSetupRemindersSentToday(), countSellerRemindersToday()]);
    const summary = await runSetupReminders({
      now: () => new Date(),
      dailyCap: Math.min(SETUP_REMINDER_DAILY_CAP, setupToday + Math.max(0, SELLER_REMINDERS_DAILY_CAP - remindersToday)),
      countSentToday: async () => setupToday,
      loadSellers: () => loadSetupReminderSellers(),
      deliver: async (sellerId, kind) => {
        const res = await fetch(`${backendUrl}/api/emails/seller-setup-reminder`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiSecret}` },
          body: JSON.stringify({ sellerId, kind }),
        });
        const body = (await res.json().catch(() => null)) as { status?: string } | null;
        if (!res.ok) throw new Error(`backend returned ${res.status}`);
        return { status: body?.status ?? "skipped" };
      },
    });
    console.info("[email] setup reminders", summary);
    return NextResponse.json({ ...summary, insights, whatsapp });
  } catch (error) {
    logServerError("email", "setup reminders run failed", {}, error);
    return NextResponse.json({ error: "Setup reminders run failed" }, { status: 500 });
  }
}
