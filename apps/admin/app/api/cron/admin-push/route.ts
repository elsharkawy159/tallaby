import { type NextRequest, NextResponse } from "next/server";
import { logServerError } from "@workspace/db/log";
import { cleanUpAdminActivity } from "@workspace/lib/notifications/server";
import { dispatchAdminPushes } from "@/lib/push/admin-push.server";

export const maxDuration = 60;

/**
 * Admin push alerts dispatcher (ROADMAP.md F-06e, 0131). Called by:
 *   - a Supabase Database Webhook on INSERT into admin_notifications (POST);
 *   - the worker every minute (GET, apps/backend/src/worker/schedules.ts).
 * Both send `Authorization: Bearer <CRON_SECRET>`. The request body is
 * ignored: each run claims the recent unpushed rows itself (pushed_at,
 * FOR UPDATE SKIP LOCKED), so repeated or parallel calls never double-send.
 */
async function run(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    return NextResponse.json(await dispatchAdminPushes());
  } catch (error) {
    logServerError("integration", "admin push dispatch failed", {}, error);
    return NextResponse.json({ error: "Dispatch failed" }, { status: 500 });
  }
}

/** One run an hour also deletes orders and sign-ins older than 90 days from the list (F-215). */
export async function GET(request: NextRequest) {
  const response = await run(request);
  if (response.ok && new Date().getUTCMinutes() === 0) {
    await cleanUpAdminActivity().catch((error: unknown) => logServerError("admin", "old activity was not deleted", {}, error));
  }
  return response;
}
export const POST = run;
