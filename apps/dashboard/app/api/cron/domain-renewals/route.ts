import { NextResponse } from "next/server";
import { logServerError } from "@workspace/db/log";
import { runDomainRenewals } from "@workspace/lib/domains/renewals/server";

export const maxDuration = 300;

/**
 * Daily (apps/backend/src/worker/schedules.ts): renews bought domains from the
 * store wallet 14 days before they expire, after a "renews soon" bell at 30
 * days (ROADMAP.md F-133g, plan §4.4). One renewal order per domain and period
 * (unique index), and renew is never sent twice for a period. Runs even while
 * the `domain_purchase` switch is off: domains already sold must keep renewing.
 */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  if (!process.env.NAMECOM_API_BASE) return NextResponse.json({ skipped: "not_configured" });
  try {
    return NextResponse.json(await runDomainRenewals());
  } catch (error) {
    if ((error as { cause?: { code?: string } })?.cause?.code === "42P01") return NextResponse.json({ skipped: "migration_missing" });
    logServerError("integration", "domain renewals run failed", {}, error);
    return NextResponse.json({ error: "Domain renewals run failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
