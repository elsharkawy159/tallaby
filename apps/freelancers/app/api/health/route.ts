import { NextResponse } from "next/server";
import { db, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";

/** Can this server reach the database? Asked by the server itself (instrumentation.ts) and the uptime check. */
export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logServerError("freelancers", "health check failed", {}, error);
    return NextResponse.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
