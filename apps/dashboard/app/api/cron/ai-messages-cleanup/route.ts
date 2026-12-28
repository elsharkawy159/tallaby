import { NextResponse } from "next/server";
import { purgeOldAiMessages } from "@/lib/ai-messages/cleanup.server";

export const maxDuration = 300;

/**
 * Daily (vercel.json; the worker's schedules): deletes AI messages older than
 * 90 days (0225, ROADMAP.md F-187), in batches. Idempotent. Before 0225 is
 * applied it answers `{ deleted: 0, reason: "migration_missing" }`. Logs
 * counts only.
 */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  try {
    return NextResponse.json(await purgeOldAiMessages());
  } catch (error) {
    console.error("[ai] messages cleanup failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "AI messages cleanup failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
