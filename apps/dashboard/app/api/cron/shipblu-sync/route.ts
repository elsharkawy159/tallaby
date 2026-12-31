import { type NextRequest, NextResponse } from "next/server";
import { syncShipbluShipments } from "@workspace/lib/shipping/shipblu-ship";

export const maxDuration = 300;

/**
 * ShipBlu safety net (ROADMAP.md F-210): re-reads open shipments, since
 * ShipBlu sends a message once and none for "lost" or "damaged". Same secret
 * header as the other crons; a doubled run is harmless.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const sync = await syncShipbluShipments({ limit: 200 }).catch((error: unknown) => {
    console.error("shipblu-sync cron: sync failed", (error as Error)?.name);
    return null;
  });
  return NextResponse.json({ sync });
}
