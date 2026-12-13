import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { Emit } from "@workspace/agent/site";

const mocks = vi.hoisted(() => ({
  sidebar: vi.fn(),
  chat: vi.fn(),
  code: vi.fn(),
}));

vi.mock("@/app/[locale]/(builder)/stores/[storeId]/editor/server/editor-agent-turn.server", () => ({ runEditorAgentSurface: mocks.sidebar }));
vi.mock("@/app/[locale]/(builder)/stores/[storeId]/editor/ai/server/edit-with-ai-turn.server", () => ({ runEditWithAiSurface: mocks.chat }));
vi.mock("@/app/[locale]/(builder)/stores/[storeId]/editor/code/server/code-editor-ai-turn.server", () => ({ runCodeEditorAiSurface: mocks.code }));

const { POST } = await import("./route");

const STORE = "22222222-2222-4222-8222-222222222222";

function call(
  surface: string,
  body: unknown,
  { headers = { "sec-fetch-site": "same-origin" }, signal }: { headers?: Record<string, string>; signal?: AbortSignal } = {},
) {
  const request = new NextRequest(`https://dashboard.tallaby.com/api/stores/${STORE}/ai/${surface}`, {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", ...headers },
    ...(signal && { signal }),
  });
  return POST(request, { params: Promise.resolve({ storeId: STORE, surface }) });
}

describe("POST /api/stores/[storeId]/ai/[surface]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("refuses a cross-site request with 403 before any core work", async () => {
    const response = await call("sidebar", { prompt: "x" }, { headers: { "sec-fetch-site": "cross-site" } });
    expect(response.status).toBe(403);
    const noHeader = await call("sidebar", { prompt: "x" }, { headers: { origin: "https://evil.example" } });
    expect(noHeader.status).toBe(403);
    expect(mocks.sidebar).not.toHaveBeenCalled();
  });

  it("answers 413 for a body over 64 KB and 400 for bad JSON", async () => {
    expect((await call("chat", { prompt: "x".repeat(70_000) })).status).toBe(413);
    expect((await call("chat", "{not json")).status).toBe(400);
    expect(mocks.chat).not.toHaveBeenCalled();
  });

  it("answers 404 for an unknown surface", async () => {
    expect((await call("toString", {})).status).toBe(404);
    expect((await call("admin", {})).status).toBe(404);
  });

  it("answers a plain 404 (not a stream) when the core fails notFound before any event", async () => {
    mocks.code.mockResolvedValue({ success: false, error: "notFound" });
    const response = await call("code_editor", { prompt: "x" });
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toBeNull();
  });

  it("streams the core's events in order, then the result", async () => {
    mocks.sidebar.mockImplementation(async (_storeId: string, _input: unknown, emit: Emit) => {
      emit({ type: "step", key: "reading" });
      await Promise.resolve();
      emit({ type: "reply_delta", text: "Hel" });
      emit({ type: "reply_delta", text: "lo" });
      return { success: true, data: { reply: "Hello" } };
    });
    const response = await call("sidebar", { prompt: "hi" });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/event-stream; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("no-cache, no-transform");
    expect(response.headers.get("x-accel-buffering")).toBe("no");
    expect(await response.text()).toBe(
      'event: step\ndata: {"key":"reading"}\n\n' +
        'event: reply_delta\ndata: {"text":"Hel"}\n\n' +
        'event: reply_delta\ndata: {"text":"lo"}\n\n' +
        'event: result\ndata: {"view":{"reply":"Hello"}}\n\n',
    );
    expect(mocks.sidebar).toHaveBeenCalledWith(STORE, { prompt: "hi" }, expect.any(Function), expect.any(AbortSignal));
  });

  it("streams an error key, including notFound after events", async () => {
    mocks.chat.mockImplementation(async (_s: string, _i: unknown, emit: Emit) => {
      emit({ type: "step", key: "routing" });
      return { success: false, error: "notFound" };
    });
    const response = await call("chat", { prompt: "x" });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('event: step\ndata: {"key":"routing"}\n\nevent: error\ndata: {"error":"notFound"}\n\n');
  });

  it("streams other error keys from a core that emitted nothing", async () => {
    mocks.chat.mockResolvedValue({ success: false, error: "rateLimited" });
    const response = await call("chat", { prompt: "x" });
    expect(await response.text()).toBe('event: error\ndata: {"error":"rateLimited"}\n\n');
  });

  it("sends error generic when the core throws", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.code.mockRejectedValue(new Error("boom"));
    const response = await call("code_editor", { prompt: "x" });
    expect(await response.text()).toBe('event: error\ndata: {"error":"generic"}\n\n');
    spy.mockRestore();
  });

  it("passes an aborted signal to the core on abort and writes no result after it", async () => {
    let seen: AbortSignal | undefined;
    let finish = () => {};
    mocks.sidebar.mockImplementation(async (_s: string, _i: unknown, emit: Emit, signal?: AbortSignal) => {
      seen = signal;
      emit({ type: "step", key: "writing" });
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      emit({ type: "reply_delta", text: "late" });
      return { success: true, data: { reply: "late" } };
    });
    const controller = new AbortController();
    const response = await call("sidebar", { prompt: "x" }, { signal: controller.signal });
    const reader = response.body!.getReader();
    const firstChunk = await reader.read();
    expect(new TextDecoder().decode(firstChunk.value)).toBe('event: step\ndata: {"key":"writing"}\n\n');

    controller.abort();
    expect(seen?.aborted).toBe(true);
    finish();
    const rest = await reader.read();
    expect(rest.done).toBe(true);
  });

  it("pings every 15 s while open and stops pinging on close", async () => {
    vi.useFakeTimers();
    try {
      let finish = () => {};
      mocks.chat.mockImplementation(async (_s: string, _i: unknown, emit: Emit) => {
        emit({ type: "step", key: "reading" });
        await new Promise<void>((resolve) => {
          finish = resolve;
        });
        return { success: true, data: { ok: 1 } };
      });
      const response = await call("chat", { prompt: "x" });
      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      await reader.read();
      await vi.advanceTimersByTimeAsync(15_000);
      expect(decoder.decode((await reader.read()).value)).toBe(": ping\n\n");
      finish();
      await vi.advanceTimersByTimeAsync(0);
      expect(decoder.decode((await reader.read()).value)).toBe('event: result\ndata: {"view":{"ok":1}}\n\n');
      expect((await reader.read()).done).toBe(true);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
