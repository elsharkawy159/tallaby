import { NextResponse } from "next/server";
import { runStorefrontUiFill } from "@/lib/stores/storefront-ui-fill.server";

export const maxDuration = 300;

/**
 * Every 10 minutes (vercel.json; a Coolify scheduled task on production, see
 * docs/plans/hetzner-migration.md): fills the shared storefront UI words of
 * one extra store language (ROADMAP.md F-144a, 0210), within 250 s so the
 * route ends inside its 300 s limit. A language left half done continues on
 * the next run. Answers `{ status: "migration_missing" }` before 0210,
 * `"ai_off"` without an AI key and `"idle"` when no language needs work.
 * Logs counts only.
 */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  try {
    return NextResponse.json(await runStorefrontUiFill({ budgetMs: 250_000 }));
  } catch (error) {
    console.error("[storefront-ui] cron failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "Storefront UI words fill failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
