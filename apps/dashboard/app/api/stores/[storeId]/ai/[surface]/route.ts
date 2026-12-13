import type { NextRequest } from "next/server";
import type { AgentEvent, Emit } from "@workspace/agent/site";
import { isSameOriginRequest } from "@/lib/http/same-origin.server";
import { runEditorAgentSurface } from "@/app/[locale]/(builder)/stores/[storeId]/editor/server/editor-agent-turn.server";
import { runEditWithAiSurface } from "@/app/[locale]/(builder)/stores/[storeId]/editor/ai/server/edit-with-ai-turn.server";
import { runCodeEditorAiSurface } from "@/app/[locale]/(builder)/stores/[storeId]/editor/code/server/code-editor-ai-turn.server";

/**
 * Streams one AI editor turn as Server-Sent Events (ROADMAP F-142w). The same
 * core functions as the server actions run here, with `emit` writing frames:
 * `step`, `reply_delta`, then exactly one `result` (the action's view) or
 * `error` (its error key), then the stream closes.
 *
 * proxy.ts skips `api/`, so this route does its own checks: same origin (CSRF)
 * before anything else, a 64 KB body cap, JSON. The seller and store come from
 * the session inside the core (`requireStore`); the body is validated there
 * with the action's own zod schema. A turn the action would answer `notFound`
 * (AI off, flags, switches, not this seller's store) answers a plain 404, not a
 * stream. A closed tab or Stop aborts the model call through `request.signal`.
 */

export const maxDuration = 60;

const MAX_BODY_BYTES = 65_536;
const PING_MS = 15_000;

type TurnResult = { success: true; data: unknown } | { success: false; error: string };
type SurfaceCore = (storeId: string, input: unknown, emit: Emit, abortSignal?: AbortSignal) => Promise<TurnResult>;

const SURFACES: Record<string, SurfaceCore> = {
  sidebar: runEditorAgentSurface,
  chat: runEditWithAiSurface,
  code_editor: runCodeEditorAiSurface,
};

const NO_STORE = { "Cache-Control": "no-store" };
const plain = (status: number) => new Response(null, { status, headers: NO_STORE });

const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  "X-Accel-Buffering": "no",
};

const frame = (event: AgentEvent): string => {
  const { type, ...data } = event;
  return `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
};

type Outcome = { ok: true; result: TurnResult } | { ok: false; error: unknown };

export async function POST(request: NextRequest, { params }: { params: Promise<{ storeId: string; surface: string }> }) {
  if (!isSameOriginRequest(request)) return plain(403);
  const { storeId, surface } = await params;
  const core = Object.hasOwn(SURFACES, surface) ? SURFACES[surface] : undefined;
  if (!core) return plain(404);

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return plain(413);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return plain(413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return plain(400);
  }

  // Events emitted before the stream opens wait here; after it opens they go straight out.
  const buffered: string[] = [];
  let write: ((chunk: string) => void) | null = null;
  let closed = false;
  let signalFirstEvent = () => {};
  const firstEvent = new Promise<"event">((resolve) => {
    signalFirstEvent = () => resolve("event");
  });
  const emit: Emit = (event) => {
    if (closed) return;
    if (write) write(frame(event));
    else {
      buffered.push(frame(event));
      signalFirstEvent();
    }
  };

  const run: Promise<Outcome> = core(storeId, body, emit, request.signal).then(
    (result) => ({ ok: true, result }),
    (error: unknown) => ({ ok: false, error }),
  );

  // A turn that fails `notFound` before saying anything is a 404, never a stream.
  const first = await Promise.race([firstEvent, run.then(() => "done" as const)]);
  if (first === "done" && buffered.length === 0) {
    const outcome = await run;
    if (outcome.ok && !outcome.result.success && outcome.result.error === "notFound") return plain(404);
  }

  const encoder = new TextEncoder();
  let ping: ReturnType<typeof setInterval> | undefined;
  let close = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };
      close = () => {
        if (ping !== undefined) clearInterval(ping);
        request.signal.removeEventListener("abort", close);
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // Already closed by the runtime.
        }
      };

      for (const chunk of buffered) send(chunk);
      buffered.length = 0;
      write = send;

      if (request.signal.aborted) return close();
      request.signal.addEventListener("abort", close, { once: true });
      ping = setInterval(() => send(": ping\n\n"), PING_MS);

      void run.then((outcome) => {
        if (!outcome.ok) {
          console.error("[ai-stream] turn failed", outcome.error instanceof Error ? outcome.error.message : outcome.error);
          send(frame({ type: "error", error: "generic" }));
        } else if (outcome.result.success) send(frame({ type: "result", view: outcome.result.data }));
        else send(frame({ type: "error", error: outcome.result.error }));
        close();
      });
    },
    cancel() {
      closed = true;
      close();
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}
