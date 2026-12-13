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
const { editorAgentInputSchema, EDITOR_AGENT_MAX_HISTORY, EDITOR_AGENT_MAX_MESSAGE, EDITOR_AGENT_MAX_SECTION_BYTES } = await import(
  "@/app/[locale]/(builder)/stores/[storeId]/editor/server/editor-agent.dto"
);
const { MAX_SECTIONS_PER_PAGE } = await import("@workspace/store-sections");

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

  it("answers 413 for a body over the cap and 400 for bad JSON", async () => {
    expect((await call("chat", { prompt: "x".repeat(300_000) })).status).toBe(413);
    expect((await call("chat", "{not json")).status).toBe(400);
    expect(mocks.chat).not.toHaveBeenCalled();
  });

  it("stops reading a chunked body with no content-length at the cap (413) without buffering the rest", async () => {
    let pulled = 0;
    const chunk = new Uint8Array(16 * 1024).fill(0x61);
    // Never ends on its own: only a reader that stops at the cap gets an answer.
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += chunk.byteLength;
        controller.enqueue(chunk);
      },
    });
    const request = new NextRequest(`https://dashboard.tallaby.com/api/stores/${STORE}/ai/chat`, {
      method: "POST",
      body,
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
      duplex: "half",
    } as ConstructorParameters<typeof NextRequest>[1]);
    expect(request.headers.get("content-length")).toBeNull();
    const response = await POST(request, { params: Promise.resolve({ storeId: STORE, surface: "chat" }) });
    expect(response.status).toBe(413);
    expect(pulled).toBeLessThanOrEqual(256 * 1024 + 4 * chunk.byteLength);
    expect(mocks.chat).not.toHaveBeenCalled();
  });

  it("refuses a request with no body (400)", async () => {
    const request = new NextRequest(`https://dashboard.tallaby.com/api/stores/${STORE}/ai/chat`, {
      method: "POST",
      headers: { "sec-fetch-site": "same-origin" },
    });
    const response = await POST(request, { params: Promise.resolve({ storeId: STORE, surface: "chat" }) });
    expect(response.status).toBe(400);
    expect(mocks.chat).not.toHaveBeenCalled();
  });

  it("accepts the largest Drag & Drop turn the action's own schema accepts", async () => {
    // A section right at the 64 KB cap, full history, a full outline, the longest message.
    const section = { id: "s1", type: "custom-section", props: { html: "" } };
    section.props.html = "ب".repeat(Math.floor((EDITOR_AGENT_MAX_SECTION_BYTES - JSON.stringify(section).length) / 2));
    const body = {
      message: "م".repeat(EDITOR_AGENT_MAX_MESSAGE),
      uiLocale: "ar",
      contentLocale: "ar",
      pageId: STORE,
      target: { kind: "page", sectionId: "s1" },
      section,
      outline: Array.from({ length: MAX_SECTIONS_PER_PAGE }, (_, i) => ({ id: `s${i}`.padEnd(64, "x"), name: "ن".repeat(120), kind: "k".repeat(20) })),
      history: Array.from({ length: EDITOR_AGENT_MAX_HISTORY }, () => ({ role: "user", text: "ه".repeat(2000) })),
    };
    expect(editorAgentInputSchema.safeParse(body).success).toBe(true);
    expect(new TextEncoder().encode(JSON.stringify(body)).byteLength).toBeGreaterThan(65_536 + 32_768);
    mocks.sidebar.mockResolvedValue({ success: true, data: { ok: 1 } });
    const response = await call("sidebar", body);
    expect(response.status).toBe(200);
    expect(mocks.sidebar).toHaveBeenCalledWith(STORE, body, expect.any(Function), expect.any(AbortSignal));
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
    mocks.code.mockRejectedValue(new Error("Failed query: select * from stores where seller_id = $1 params: seller-secret"));
    const response = await call("code_editor", { prompt: "x" });
    expect(await response.text()).toBe('event: error\ndata: {"error":"generic"}\n\n');
    // The error's name only, never its message (a query and its params).
    expect(spy).toHaveBeenCalledWith("[ai-stream] turn failed", "Error");
    expect(JSON.stringify(spy.mock.calls)).not.toContain("seller-secret");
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
