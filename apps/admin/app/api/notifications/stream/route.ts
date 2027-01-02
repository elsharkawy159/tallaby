import type { NextRequest } from "next/server";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { isLive, listenToAdminNotifications } from "@/lib/live/admin-live.server";

/** Under the usual 30 to 100 seconds after which a proxy cuts a silent connection. */
const BEAT_MS = 25_000;
/** The page connects again by itself, and is checked again with it. */
const LIFE_MS = 5 * 60_000;
const MAX_PER_ADMIN = 8;
const open = new Map<string, number>();

/**
 * Tells an open admin page to look again (server-sent events, F-215). It never
 * carries what happened: the page asks for that through the normal checks. It
 * beats only while the Supabase channel is joined, so a page that hears nothing
 * knows to ask by itself (notifications-live.client.tsx).
 */
export async function GET(request: NextRequest) {
  const admin = await getCurrentAdminUser().catch(() => null);
  if (!admin) return new Response(null, { status: 401 });
  const mine = open.get(admin.id) ?? 0;
  if (mine >= MAX_PER_ADMIN) return new Response(null, { status: 429 });
  open.set(admin.id, mine + 1);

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
      // A comment keeps the connection open without telling the page that news arrives.
      const beat = () => send(isLive() ? "event: beat\ndata: 1\n\n" : ": waiting\n\n");
      const stop = listenToAdminNotifications(() => send("data: 1\n\n"));
      const beats = setInterval(beat, BEAT_MS);
      // The channel takes a moment to join.
      const firstBeat = setTimeout(beat, 3_000);
      const end = setTimeout(() => close(), LIFE_MS);
      let closed = false;
      close = () => {
        if (closed) return;
        closed = true;
        stop();
        clearInterval(beats);
        clearTimeout(firstBeat);
        clearTimeout(end);
        const left = (open.get(admin.id) ?? 1) - 1;
        if (left > 0) open.set(admin.id, left);
        else open.delete(admin.id);
        try {
          controller.close();
        } catch {
          // The browser closed it first.
        }
      };
      request.signal.addEventListener("abort", () => close());
      send("retry: 5000\n\n");
      beat();
      if (request.signal.aborted) close();
    },
    cancel: () => close(),
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
