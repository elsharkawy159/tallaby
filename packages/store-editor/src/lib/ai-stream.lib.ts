/**
 * The browser side of a streamed AI editor turn (ROADMAP F-142w): POSTs JSON to
 * the dashboard's same-origin SSE route and turns its frames into handler calls.
 * Exactly one of `onResult` / `onError` is called per turn.
 */

export type AiStreamHandlers<TView> = {
  onStep(key: string): void;
  onDelta(text: string): void;
  onResult(view: TView): void;
  onError(error: string): void;
};

const statusError = (status: number) => (status === 404 ? "notFound" : status === 429 ? "rateLimited" : "generic");

type Frame = { event: string; data: string };

/** One SSE frame (lines without the blank separator); null for a comment-only or data-less frame. */
function parseFrame(block: string): Frame | null {
  let event = "message";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line === "" || line.startsWith(":")) continue;
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") event = value;
    else if (field === "data") data.push(value);
  }
  return data.length ? { event, data: data.join("\n") } : null;
}

/** POSTs JSON, parses SSE frames, calls handlers; resolves when the stream ends; a stream that ends without result/error calls onError("generic"); abort → onError("stopped"). */
export async function streamAiTurn<TView>(url: string, body: unknown, handlers: AiStreamHandlers<TView>, signal?: AbortSignal): Promise<void> {
  let settled = false;
  const settle = (fn: () => void) => {
    if (settled) return;
    settled = true;
    fn();
  };
  const failed = () => settle(() => handlers.onError(signal?.aborted ? "stopped" : "generic"));

  if (signal?.aborted) return failed();

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
      ...(signal && { signal }),
    });
  } catch {
    return failed();
  }
  if (!response.ok || !response.body) {
    const error = response.ok ? "generic" : statusError(response.status);
    return settle(() => handlers.onError(signal?.aborted ? "stopped" : error));
  }

  const reader = response.body.getReader();
  const onAbort = () => void reader.cancel().catch(() => {});
  signal?.addEventListener("abort", onAbort, { once: true });

  const dispatch = (frame: Frame) => {
    let data: unknown;
    try {
      data = JSON.parse(frame.data);
    } catch {
      return;
    }
    if (!data || typeof data !== "object") return;
    const fields = data as { key?: unknown; text?: unknown; view?: unknown; error?: unknown };
    if (frame.event === "step" && typeof fields.key === "string") handlers.onStep(fields.key);
    else if (frame.event === "reply_delta" && typeof fields.text === "string") handlers.onDelta(fields.text);
    else if (frame.event === "result" && "view" in fields) settle(() => handlers.onResult(fields.view as TView));
    else if (frame.event === "error") settle(() => handlers.onError(typeof fields.error === "string" ? fields.error : "generic"));
  };

  const decoder = new TextDecoder();
  let pending = "";
  /** Adds decoded text and dispatches every complete frame; a trailing "\r" waits for a possible "\n" until the end. */
  const feed = (text: string, end: boolean) => {
    let all = pending + text;
    const heldCr = !end && all.endsWith("\r");
    if (heldCr) all = all.slice(0, -1);
    all = all.replace(/\r\n?/g, "\n");
    const blocks = all.split("\n\n");
    pending = (blocks.pop() ?? "") + (heldCr ? "\r" : "");
    for (const block of blocks) {
      if (settled) return;
      const frame = parseFrame(block);
      if (frame) dispatch(frame);
    }
  };

  try {
    while (!settled) {
      const { value, done } = await reader.read();
      if (done) break;
      feed(decoder.decode(value, { stream: true }), false);
    }
    // A final frame without its blank line is incomplete, so it is dropped (SSE rules).
    if (!settled) feed(decoder.decode(), true);
  } catch {
    // Network drop or abort: handled below.
  } finally {
    signal?.removeEventListener("abort", onAbort);
    if (settled) void reader.cancel().catch(() => {});
  }
  failed();
}
