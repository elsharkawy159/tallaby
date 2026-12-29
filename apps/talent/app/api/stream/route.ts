import type { NextRequest } from "next/server";
import { sessionUserId } from "@/lib/auth/session.server";
import { live } from "@/lib/live.server";

/** Under the usual 30 to 100 seconds after which a proxy cuts a silent connection. */
const BEAT_MS = 25_000;
/** The page connects again by itself, and signs in again with it. */
const LIFE_MS = 10 * 60_000;
const MAX_PER_PERSON = 5;
const open = new Map<string, number>();

/**
 * Tells an open page to look again (server-sent events). It never carries what
 * changed: the page asks for that through the normal checks. A page that hears
 * no beat looks by itself every few seconds (lib/live.client.ts).
 */
export async function GET(request: NextRequest) {
  const userId = await sessionUserId();
  if (!userId) return new Response(null, { status: 401 });
  const mine = open.get(userId) ?? 0;
  if (mine >= MAX_PER_PERSON) return new Response(null, { status: 429 });
  open.set(userId, mine + 1);

  let close = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      const send = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          close();
        }
      };
      const stop = live.listen(userId, () => send("data: 1\n\n"));
      const beat = setInterval(() => send("event: beat\ndata: 1\n\n"), BEAT_MS);
      const end = setTimeout(() => close(), LIFE_MS);
      let closed = false;
      close = () => {
        if (closed) return;
        closed = true;
        stop();
        clearInterval(beat);
        clearTimeout(end);
        const left = (open.get(userId) ?? 1) - 1;
        if (left > 0) open.set(userId, left);
        else open.delete(userId);
        try {
          controller.close();
        } catch {
          // The browser closed it first.
        }
      };
      request.signal.addEventListener("abort", () => close());
      send("retry: 3000\nevent: beat\ndata: 1\n\n");
      if (request.signal.aborted) close();
    },
    cancel: () => close(),
  });
  return new Response(body, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" } });
}
