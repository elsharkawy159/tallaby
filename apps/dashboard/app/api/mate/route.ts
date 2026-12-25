import { NextResponse, type NextRequest } from "next/server";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { createSharedRateLimiter } from "@workspace/redis";
import { MATE_LIMITS, mateRequestSchema, type MateErrorCode, type MateResponse } from "@/lib/mate/mate.dto";
import { askMate } from "@/lib/mate/mate.server";
import { MATE_STATUS } from "@/lib/mate/mate-status.lib";

/**
 * Tallaby Mate, the dashboard help chat (ROADMAP.md F-135c,
 * docs/plans/tallaby-mate.md §4): one question in, a short answer with links
 * out. The work is in lib/mate/mate.server.ts.
 */

export const maxDuration = 60;

// Bursts only; the daily cap in askMate is the real, cross-instance limit.
const burstLimiter = createSharedRateLimiter({ name: "ai-mate", limit: 10, windowMs: 60_000 });

/** Room for the longest allowed message, history and path in any encoding. */
const MAX_BODY_BYTES = (MATE_LIMITS.maxMessageLength + MATE_LIMITS.maxHistoryTotalLength + MATE_LIMITS.maxPagePathLength) * 4 + 4096;

const fail = (error: MateErrorCode) => NextResponse.json<MateResponse>({ ok: false, error }, { status: MATE_STATUS[error] });

export async function POST(request: NextRequest) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return fail("tooLong");

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return fail("invalid");
  }
  if (raw.length > MAX_BODY_BYTES) return fail("tooLong");

  let seller: { sellerId: string; userId: string };
  try {
    const context = await requireSeller();
    seller = { sellerId: context.sellerId, userId: context.userId };
  } catch (error) {
    if (!isAccessError(error)) throw error;
    return fail("unauthorized");
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail("invalid");
  }
  const parsed = mateRequestSchema.safeParse(body);
  if (!parsed.success) {
    const tooLong = parsed.error.issues.some((issue) => issue.code === "too_big" || issue.message === "history too long");
    return fail(tooLong ? "tooLong" : "invalid");
  }

  if (!(await burstLimiter.consume(seller.sellerId)).ok) return fail("rateLimited");

  try {
    const result = await askMate(seller, parsed.data);
    return result.ok ? NextResponse.json<MateResponse>(result) : fail(result.error);
  } catch (error) {
    console.error("[mate] failed", error instanceof Error ? error.name : "unknown");
    return fail("failed");
  }
}
