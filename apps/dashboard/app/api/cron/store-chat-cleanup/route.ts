import { NextResponse } from "next/server";
import { cleanUpStoreChat } from "@workspace/chat-agent/cleanup";

export const maxDuration = 300;

/** Postgres `undefined_table`. */
const isMissingTable = (error: unknown) => [error, (error as { cause?: unknown } | null)?.cause].some((e) => (e as { code?: unknown } | null | undefined)?.code === "42P01");

/**
 * Daily (vercel.json; the worker's schedules): Tallaby Chat (0256, ROADMAP.md
 * F-206b) deletes chats 90 days after their last message and gives back
 * replies whose answer never came. Idempotent. Before 0256 is applied it
 * answers `{ reason: "migration_missing" }`. Logs counts only.
 */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  try {
    return NextResponse.json(await cleanUpStoreChat());
  } catch (error) {
    if (isMissingTable(error)) return NextResponse.json({ reason: "migration_missing" });
    console.error("[store_chat] cleanup failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "Store chat cleanup failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
