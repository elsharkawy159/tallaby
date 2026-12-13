import { editorAgentModelOutputSchema, editorAgentModelOutputWithSuggestionsSchema } from "@workspace/store-sections/agent-server";
import { describe, expect, it, vi } from "vitest";
import type { AiMeter } from "./meter.server";
import { runSiteEdit, SITE_EDIT_MAX_OUTPUT_TOKENS, type SiteEditInput } from "./site-edit.server";

const meterFake = (calls = 0) =>
  ({
    calls,
    cachedCalls: 0,
    usdLive: true,
    open: vi.fn(),
    charge: vi.fn(),
    model: vi.fn(async () => ({ reply: "ok", ops: [] })),
    refund: vi.fn(async () => undefined),
    settle: vi.fn(async () => 2),
    creditsLeft: vi.fn(async () => 5),
  }) as unknown as AiMeter & Record<string, ReturnType<typeof vi.fn>>;

const input = { allowCode: false, content: { sections: [] } } as unknown as SiteEditInput;
const resultWith = (applied: unknown[]) => ({ applied, reply: "r" }) as never;

describe("runSiteEdit", () => {
  it("settles with changed=true when something applied", async () => {
    const meter = meterFake();
    const engine = vi.fn(async () => resultWith([{}]));
    const out = await runSiteEdit(meter, 5, input, { runEditorAgentTurn: engine });
    expect(meter.settle).toHaveBeenCalledWith({ changed: true });
    expect(out).toMatchObject({ ok: true, pointsUsed: 2 });
    expect(meter.refund).not.toHaveBeenCalled();
  });

  it("settles with changed=false when nothing applied", async () => {
    const meter = meterFake();
    await runSiteEdit(meter, 5, input, { runEditorAgentTurn: vi.fn(async () => resultWith([])) });
    expect(meter.settle).toHaveBeenCalledWith({ changed: false });
  });

  it("keeps the point of an answer-only turn with a reply", async () => {
    const meter = meterFake();
    await runSiteEdit(meter, 5, { ...input, keepPointWithoutChange: true }, { runEditorAgentTurn: vi.fn(async () => resultWith([])) });
    expect(meter.settle).toHaveBeenCalledWith({ changed: true });
  });

  it("refunds an answer-only turn with an empty reply", async () => {
    const meter = meterFake();
    const empty = vi.fn(async () => ({ applied: [], reply: "  " }) as never);
    await runSiteEdit(meter, 5, { ...input, keepPointWithoutChange: true }, { runEditorAgentTurn: empty });
    expect(meter.settle).toHaveBeenCalledWith({ changed: false });
  });

  it("refunds once and returns aiFailed when the engine throws", async () => {
    const meter = meterFake();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const out = await runSiteEdit(meter, 5, input, { runEditorAgentTurn: vi.fn(async () => { throw new Error("boom"); }) });
    expect(out).toEqual({ ok: false, error: "aiFailed", kind: "failed" });
    expect(meter.refund).toHaveBeenCalledTimes(1);
    expect(meter.settle).not.toHaveBeenCalled();
  });

  it("limits model calls to max(1, remaining - meter.calls)", async () => {
    const seen: number[] = [];
    const engine = vi.fn(async (req: { maxModelCalls: number }) => { seen.push(req.maxModelCalls); return resultWith([]); });
    await runSiteEdit(meterFake(1), 5, input, { runEditorAgentTurn: engine as never });
    await runSiteEdit(meterFake(9), 5, input, { runEditorAgentTurn: engine as never });
    expect(seen).toEqual([4, 1]);
  });

  it("picks the schema by suggestions and passes the output cap", async () => {
    for (const [suggestions, schema] of [[true, editorAgentModelOutputWithSuggestionsSchema], [false, editorAgentModelOutputSchema]] as const) {
      const meter = meterFake();
      const engine = vi.fn(async (_req: unknown, deps: { callModel: (a: { system: string; text: string; attempt: 1 }) => Promise<unknown> }) => {
        await deps.callModel({ system: "s", text: "t", attempt: 1 });
        return resultWith([]);
      });
      await runSiteEdit(meter, 5, { ...input, suggestions }, { runEditorAgentTurn: engine as never });
      expect(meter.model).toHaveBeenCalledWith({ schema, system: "s", text: "t", maxOutputTokens: SITE_EDIT_MAX_OUTPUT_TOKENS, onPartial: expect.any(Function) });
    }
  });

  it("passes the smart tier, its feature and the given output cap on a smart turn", async () => {
    const meter = meterFake();
    const engine = vi.fn(async (_req: unknown, deps: { callModel: (a: { system: string; text: string; attempt: 1 }) => Promise<unknown> }) => {
      await deps.callModel({ system: "s", text: "t", attempt: 1 });
      return resultWith([]);
    });
    await runSiteEdit(meter, 5, { ...input, tier: "smart", maxOutputTokens: 6000 }, { runEditorAgentTurn: engine as never });
    expect(meter.model).toHaveBeenCalledWith(expect.objectContaining({ tier: "smart", feature: "site_edit_smart", maxOutputTokens: 6000 }));
    expect(engine.mock.calls[0]?.[0]).not.toHaveProperty("tier");
    expect(engine.mock.calls[0]?.[0]).not.toHaveProperty("maxOutputTokens");
  });

  it("emits steps in order and reply deltas that join to the final reply", async () => {
    const meter = meterFake();
    (meter.model as unknown as ReturnType<typeof vi.fn>).mockImplementation((async (args: { onPartial: (p: unknown) => void }) => {
      args.onPartial({ reply: "He" });
      args.onPartial({ reply: "Hello" });
      args.onPartial({ reply: "Hi" });
      return { reply: "Hello", ops: [] };
    }) as never);
    const engine = vi.fn(async (_req: unknown, deps: { callModel: (a: { system: string; text: string; attempt: 1 | 2 }) => Promise<unknown> }) => {
      await deps.callModel({ system: "s", text: "t", attempt: 1 });
      await deps.callModel({ system: "s", text: "t2", attempt: 2 });
      return resultWith([]);
    });
    const events: Array<{ type: string; key?: string; text?: string }> = [];
    await runSiteEdit(meter, 5, input, { runEditorAgentTurn: engine as never }, (e) => events.push(e));
    expect(events.filter((e) => e.type === "step").map((e) => e.key)).toEqual(["writing", "checking", "fixing", "checking"]);
    expect(events.slice(1, 3).map((e) => e.text).join("")).toBe("Hello");
  });
});
