import { beforeEach, describe, expect, it, vi } from "vitest";

/** Activity log and idempotency without a database (F-17a); rest.integration.test.ts runs the real queries. */
const state = vi.hoisted(() => ({ inserts: [] as Record<string, unknown>[], results: [] as unknown[], row: null as unknown, updates: [] as Record<string, unknown>[] }));

vi.mock("@workspace/db", async () => {
  const orm = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  const select = { from: () => select, where: () => select, limit: async () => (state.row ? [state.row] : []) };
  return {
    ...orm,
    ...schema,
    db: {
      insert: () => ({
        values: (values: Record<string, unknown>) => {
          state.inserts.push(values);
          const returning = async () => {
            const result = state.results.shift() ?? [{ id: "call-1" }];
            if (result instanceof Error) throw result;
            return result;
          };
          return { onConflictDoNothing: () => ({ returning }) };
        },
      }),
      select: () => select,
      update: () => ({
        set: (values: Record<string, unknown>) => {
          state.updates.push(values);
          return { where: async () => undefined };
        },
      }),
    },
  };
});
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));

const { beginIdempotentCall, finishIdempotentCall, recordAgentToolCall } = await import("./calls.server");

const oldCheck = () => Object.assign(new Error("Failed query"), { cause: { code: "23514", constraint_name: "agent_tool_calls_source_check" } });
const call = { grantId: "g", sellerId: "s", storeId: "t", tool: "POST /v1/coupons", status: "ok" as const };
const request = { source: "api" as const, grantId: "g", sellerId: "s", storeId: "t", tool: "POST /v1/coupons", idempotencyKey: "k", requestHash: "hash" };

beforeEach(() => {
  state.inserts = [];
  state.results = [];
  state.updates = [];
  state.row = null;
});

describe("before migration 0198", () => {
  it("logs an API call with a source the old check allows", async () => {
    state.results = [oldCheck()];
    expect(await recordAgentToolCall({ ...call, source: "api" })).toBe(true);
    expect(state.inserts.map((row) => row.source)).toEqual(["api", "mcp"]);
  });

  it("claims an idempotency key the same way", async () => {
    state.results = [oldCheck()];
    expect(await beginIdempotentCall(request)).toEqual({ kind: "run", callId: "call-1" });
    expect(state.inserts.map((row) => row.source)).toEqual(["api", "mcp"]);
  });

  it("never retries another source or another error, and never fails the request", async () => {
    state.results = [oldCheck()];
    expect(await recordAgentToolCall(call)).toBe(true);
    state.results = [Object.assign(new Error("x"), { cause: { code: "57014" } })];
    expect(await recordAgentToolCall({ ...call, source: "api" })).toBe(true);
    expect(state.inserts).toHaveLength(2);
  });
});

describe("text the database refuses", () => {
  it("never reaches a jsonb column, in an argument, a key or a result", async () => {
    const broken = { ["k\ud83d"]: `${"x".repeat(79)}😀`, deep: ["\udc00", "a\u0000b"] };
    await recordAgentToolCall({ ...call, args: broken, resultRef: broken });
    await beginIdempotentCall({ ...request, args: broken });
    await finishIdempotentCall("c", { status: "ok", requestHash: "hash", resultRef: broken });
    const texts = JSON.stringify([state.inserts, state.updates]);
    // JSON.stringify writes half a pair, or a NUL, as an escape.
    expect(texts).not.toMatch(/\\u(?:d[89ab]|d[c-f]|0000)/i);
    expect(texts).toContain("😀");
  });
});

describe("idempotency keys", () => {
  const taken = (row: object) => {
    state.results = [[]];
    state.row = { tool: request.tool, status: "ok", resultRef: { request: "hash", result: { id: 1 } }, expired: false, ...row };
    return beginIdempotentCall(request);
  };

  it("replays a finished request, and refuses a running or different one", async () => {
    expect(await taken({})).toEqual({ kind: "replay", resultRef: { id: 1 } });
    expect(await taken({ status: "error", resultRef: { request: "hash" } })).toEqual({ kind: "in_progress" });
    expect(await taken({ resultRef: { request: "other" } })).toEqual({ kind: "mismatch" });
    expect(await taken({ tool: "POST /v1/inventory" })).toEqual({ kind: "mismatch" });
  });

  it("frees a key that is a day old", async () => {
    expect(await taken({ expired: true })).toEqual({ kind: "run", callId: "call-1" });
    expect(state.updates).toEqual([{ idempotencyKey: null }]);
  });

  it("lets go of the key after a refusal and keeps it when the outcome is unknown", async () => {
    await finishIdempotentCall("c", { status: "error", errorCode: "conflict" });
    await finishIdempotentCall("c", { status: "error", errorCode: "internal_error", keepKey: true });
    await finishIdempotentCall("c", { status: "ok", requestHash: "hash", resultRef: { id: 1 } });
    expect(state.updates[0]).toMatchObject({ idempotencyKey: null, resultRef: null });
    expect(state.updates[1]).not.toHaveProperty("idempotencyKey");
    expect(state.updates[2]).toMatchObject({ status: "ok", errorCode: null, resultRef: { request: "hash", result: { id: 1 } } });
  });
});
