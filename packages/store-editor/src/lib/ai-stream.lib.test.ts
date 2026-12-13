import { afterEach, describe, expect, it, vi } from "vitest";
import { streamAiTurn, type AiStreamHandlers } from "./ai-stream.lib";

function recorder() {
  const calls: Array<[string, unknown]> = [];
  const handlers: AiStreamHandlers<unknown> = {
    onStep: (key) => calls.push(["step", key]),
    onDelta: (text) => calls.push(["delta", text]),
    onResult: (view) => calls.push(["result", view]),
    onError: (error) => calls.push(["error", error]),
  };
  return { calls, handlers };
}

function streamOf(chunks: Array<string | Uint8Array>, { keepOpen = false } = {}) {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(typeof chunk === "string" ? encoder.encode(chunk) : chunk);
      if (!keepOpen) controller.close();
    },
  });
}

function mockFetch(response: Response) {
  const fetchMock = vi.fn(async (..._args: unknown[]) => response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const sse = (status = 200, chunks: Array<string | Uint8Array> = [], opts?: { keepOpen?: boolean }) =>
  new Response(streamOf(chunks, opts), { status, headers: { "content-type": "text/event-stream" } });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("streamAiTurn", () => {
  it("POSTs JSON same-origin and parses frames split across chunks", async () => {
    const fetchMock = mockFetch(
      sse(200, ['event: st', 'ep\ndata: {"key":"reading"}\n', "\nevent: reply_delta\ndata: {\"te", 'xt":"مرح"}\n\nevent: reply_delta\ndata: {"text":"با"}\n\n', 'event: result\ndata: {"view":{"reply":"مرحبا"}}\n\n']),
    );
    const { calls, handlers } = recorder();
    await streamAiTurn("/api/stores/s1/ai/chat", { prompt: "hi" }, handlers);
    expect(calls).toEqual([
      ["step", "reading"],
      ["delta", "مرح"],
      ["delta", "با"],
      ["result", { reply: "مرحبا" }],
    ]);
    expect(fetchMock).toHaveBeenCalledWith("/api/stores/s1/ai/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: "hi" }),
      credentials: "same-origin",
    });
  });

  it("handles \\r\\n line endings split between chunks and a multi-byte character split across chunks", async () => {
    const bytes = new TextEncoder().encode('event: reply_delta\r\ndata: {"text":"é"}\r\n\r\n');
    const cut = bytes.indexOf(0xc3) + 1;
    const crCut = 'event: result\r\ndata: {"view":1}\r';
    mockFetch(sse(200, [bytes.slice(0, cut), bytes.slice(cut), crCut, "\n\r\n"]));
    const { calls, handlers } = recorder();
    await streamAiTurn("/x", {}, handlers);
    expect(calls).toEqual([
      ["delta", "é"],
      ["result", 1],
    ]);
  });

  it("ignores ping comments, unknown events and bad JSON", async () => {
    mockFetch(sse(200, [": ping\n\n", "event: other\ndata: {}\n\n", "event: step\ndata: nope\n\n", 'event: error\ndata: {"error":"aiFailed"}\n\n']));
    const { calls, handlers } = recorder();
    await streamAiTurn("/x", {}, handlers);
    expect(calls).toEqual([["error", "aiFailed"]]);
  });

  it("calls onError generic once when the stream is cut without result", async () => {
    mockFetch(sse(200, ['event: step\ndata: {"key":"writing"}\n\nevent: reply_delta\ndata: {"text":"half"}']));
    const { calls, handlers } = recorder();
    await streamAiTurn("/x", {}, handlers);
    expect(calls).toEqual([
      ["step", "writing"],
      ["error", "generic"],
    ]);
  });

  it("maps HTTP statuses to error keys", async () => {
    for (const [status, error] of [
      [404, "notFound"],
      [429, "rateLimited"],
      [403, "generic"],
      [500, "generic"],
    ] as const) {
      mockFetch(new Response(null, { status }));
      const { calls, handlers } = recorder();
      await streamAiTurn("/x", {}, handlers);
      expect(calls).toEqual([["error", error]]);
    }
  });

  it("calls onError generic when fetch fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("network");
      }),
    );
    const { calls, handlers } = recorder();
    await streamAiTurn("/x", {}, handlers);
    expect(calls).toEqual([["error", "generic"]]);
  });

  it("calls onError stopped on abort mid-stream", async () => {
    mockFetch(sse(200, ['event: step\ndata: {"key":"writing"}\n\n'], { keepOpen: true }));
    const controller = new AbortController();
    const { calls, handlers } = recorder();
    const done = streamAiTurn("/x", {}, { ...handlers, onStep: (key) => (handlers.onStep(key), controller.abort()) }, controller.signal);
    await done;
    expect(calls).toEqual([
      ["step", "writing"],
      ["error", "stopped"],
    ]);
  });

  it("calls onError stopped when the request is aborted before or during fetch", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchMock = mockFetch(sse(200, []));
    const { calls, handlers } = recorder();
    await streamAiTurn("/x", {}, handlers, controller.signal);
    expect(calls).toEqual([["error", "stopped"]]);
    expect(fetchMock).not.toHaveBeenCalled();

    const during = new AbortController();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        during.abort();
        throw new DOMException("aborted", "AbortError");
      }),
    );
    const second = recorder();
    await streamAiTurn("/x", {}, second.handlers, during.signal);
    expect(second.calls).toEqual([["error", "stopped"]]);
  });
});
