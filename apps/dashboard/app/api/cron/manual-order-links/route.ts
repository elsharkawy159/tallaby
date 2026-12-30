import { NextResponse } from "next/server";
import { db } from "@workspace/db";
import { chargeAgedOrderFees } from "@workspace/db/wallet";

export const maxDuration = 300;

/**
 * Daily: runs the 14-day order fee job (fee on delivery, owner 2026-11-26;
 * `/api/cron/aged-order-fees` runs the same job on its own). The name is from
 * when it also cancelled order links nobody confirmed; that stopped (owner,
 * 2026-12-30: only the seller or the customer cancels an order). The path stays
 * because the live scheduled task calls it. An unconfirmed link is never
 * charged (`orderOpenForAgedFee`), and a second run never charges twice.
 */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  let agedOrderFees: unknown;
  try {
    agedOrderFees = await chargeAgedOrderFees(db);
  } catch (error) {
    console.error("[fee] aged order fees failed in manual-order-links", error instanceof Error ? error.message : error);
    agedOrderFees = { error: "failed" };
  }
  return NextResponse.json({ agedOrderFees });
}

export const GET = run;
export const POST = run;
