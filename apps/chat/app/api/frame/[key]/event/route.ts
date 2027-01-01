import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { countSiteEvent, findOutsideSite } from "@workspace/chat-agent";
import { logServerError } from "@workspace/db/log";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { createSharedRateLimiter } from "@workspace/redis";
import { VISITOR_HEADER } from "@/lib/visitor.lib";

/** A shopper opened the chat, or a product in it. Only our own frame can send the header (see the chat's route). Nothing about the shopper is kept. */

const eventSchema = z.object({ event: z.enum(["opened", "clicked"]) });
const events = createSharedRateLimiter({ name: "chat-event", limit: 60, windowMs: 10 * 60_000 });
const none = (status: number) => new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  try {
    if (!request.headers.has(VISITOR_HEADER)) return none(403);
    if (Number(request.headers.get("content-length") ?? 0) > 200) return none(400);
    const body = eventSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return none(400);
    const site = await findOutsideSite((await params).key);
    if (!site) return none(404);
    if (!(await events.consume(`${site.scope.siteId}:${getClientIp(request.headers) ?? "unknown"}`)).ok) return none(429);
    await countSiteEvent(site.scope, body.data.event);
    return none(204);
  } catch (error) {
    logServerError("store-chat", "an event was not counted", {}, error);
    return none(500);
  }
}
