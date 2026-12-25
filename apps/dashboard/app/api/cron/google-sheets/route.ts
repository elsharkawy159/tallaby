import { type NextRequest, NextResponse } from "next/server";
import { getOrderLock } from "@workspace/lib/billing/order-lock";
import { readGoogleClientEnv } from "@workspace/lib/integrations";
import { exportStoreOrdersToSheet, listStoresForDailySheetExport } from "@workspace/lib/integrations/server";

export const maxDuration = 300;

/**
 * Not scheduled: sellers export from the app's page (owner, 2026-12-25). Run by
 * hand, it appends each connected store's new orders to its
 * Google Sheet and refreshes existing rows (PLAN.md §9.2, P7-06). Same secret
 * header as the ecommerce crons. The export is idempotent by order id, so a
 * retried or doubled run is harmless. 404 when Google OAuth is not configured.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const client = readGoogleClientEnv();
  if (!client) return new NextResponse("Not found", { status: 404 });

  const targets = await listStoresForDailySheetExport();
  const summary = { stores: targets.length, ok: 0, errors: 0, appended: 0 };
  for (const { sellerId, storeId } of targets) {
    // Hidden until the first top-up (F-68). A later run appends what this one skipped.
    if ((await getOrderLock(sellerId)).ordersLocked) continue;
    const result = await exportStoreOrdersToSheet(sellerId, storeId, client).catch(() => null);
    if (result?.success) {
      summary.ok++;
      summary.appended += result.data.appended;
    } else {
      summary.errors++;
      console.error(`google-sheets cron: store ${storeId} failed:`, result && !result.success ? result.error : "exception");
    }
  }
  return NextResponse.json(summary);
}
