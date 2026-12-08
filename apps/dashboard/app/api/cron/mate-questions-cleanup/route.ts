import { NextResponse } from "next/server";
import { purgeOldMateQuestions } from "@/lib/mate/mate-cleanup.server";

export const maxDuration = 300;

/**
 * Daily (vercel.json; Coolify scheduled task on production): deletes Tallaby
 * Mate questions older than 90 days (0204, docs/plans/tallaby-mate.md §5.4,
 * ROADMAP.md F-135e), in batches. Idempotent, so a retried or missed run is
 * harmless. Before 0204 is applied it answers `{ deleted: 0, reason:
 * "migration_missing" }`. Logs counts only.
 */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  try {
    return NextResponse.json(await purgeOldMateQuestions());
  } catch (error) {
    console.error("[mate] questions cleanup failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "Mate questions cleanup failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
