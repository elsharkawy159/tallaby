import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { rateAiMessage } from "@/lib/ai-messages/feedback.server";
import { isSameOriginRequest } from "@/lib/http/same-origin.server";

/** Like or Dislike on an AI answer (0225, ROADMAP.md F-187). The session check is in `rateAiMessage`. */

const MAX_BODY_BYTES = 256;

const bodySchema = z.object({ messageId: z.uuid(), value: z.union([z.literal(1), z.literal(-1)]) });

const answer = (status: number) => NextResponse.json({ ok: status === 200 }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return answer(403);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return answer(413);
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return answer(413);
    body = JSON.parse(raw);
  } catch {
    return answer(400);
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return answer(400);
  try {
    return answer((await rateAiMessage(parsed.data.messageId, parsed.data.value)) ? 200 : 404);
  } catch (error) {
    console.error("[ai] feedback failed", error instanceof Error ? error.name : "unknown");
    return answer(500);
  }
}
