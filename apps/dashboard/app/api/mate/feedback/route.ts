import { NextResponse, type NextRequest } from "next/server";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { mateFeedbackSchema, type MateErrorCode, type MateFeedbackResponse } from "@/lib/mate/mate.dto";
import { setMateFeedback } from "@/lib/mate/mate-log.server";
import { mateEnabled } from "@/lib/mate/mate.server";
import { MATE_STATUS } from "@/lib/mate/mate-status.lib";

/** 👍 / 👎 on a Tallaby Mate answer (docs/plans/tallaby-mate.md §5.4). Only the seller's own question. */

const burstLimiter = createRateLimiter({ limit: 30, windowMs: 60_000 });

const MAX_BODY_BYTES = 512;

const fail = (error: MateErrorCode) => NextResponse.json<MateFeedbackResponse>({ ok: false, error }, { status: MATE_STATUS[error] });

export async function POST(request: NextRequest) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return fail("tooLong");

  let sellerId: string;
  try {
    sellerId = (await requireSeller()).sellerId;
  } catch (error) {
    if (!isAccessError(error)) throw error;
    return fail("unauthorized");
  }

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return fail("tooLong");
    body = JSON.parse(raw);
  } catch {
    return fail("invalid");
  }
  const parsed = mateFeedbackSchema.safeParse(body);
  if (!parsed.success) return fail("invalid");

  if (!burstLimiter.check(sellerId)) return fail("rateLimited");
  if (!(await mateEnabled())) return fail("disabled");

  const saved = await setMateFeedback({ sellerId, questionId: parsed.data.questionId, value: parsed.data.value });
  return saved ? NextResponse.json<MateFeedbackResponse>({ ok: true }) : fail("notFound");
}
