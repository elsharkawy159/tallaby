import { joinSectionFile } from "@workspace/store-sections/code-file";
import { buildAgentContent, editorAgentModelOutputSchema, editorAgentModelOutputWithSuggestionsSchema } from "@workspace/store-sections/agent-server";
import { describe, expect, it, vi } from "vitest";
import type { AiMeter } from "./meter.server";
import { runSiteEdit, SITE_EDIT_MAX_OUTPUT_TOKENS, type SiteEditInput } from "./site-edit.server";

const meterFake = (calls = 0) =>
  ({
    calls,
    cachedCalls: 0,
    billingLive: true,
    open: vi.fn(),
    charge: vi.fn(),
    model: vi.fn(async () => ({ reply: "ok", ops: [] })),
    refund: vi.fn(async () => undefined),
    settle: vi.fn(async () => 2),
    creditsLeft: vi.fn(async () => 5),
  }) as unknown as AiMeter & Record<string, ReturnType<typeof vi.fn>>;

const input = { allowCode: false, content: { sections: [] } } as unknown as SiteEditInput;
const resultWith = (applied: unknown[]) => ({ applied, photoAsks: [], reply: "r" }) as never;

describe("runSiteEdit", () => {
  it("settles with changed=true when something applied", async () => {
    const meter = meterFake();
    const engine = vi.fn(async () => resultWith([{}]));
    const out = await runSiteEdit(meter, 5, input, { runEditorAgentTurn: engine });
    expect(meter.settle).toHaveBeenCalledWith({ changed: true });
    expect(out).toMatchObject({ ok: true, pointsUsed: 2 });
    expect(meter.refund).not.toHaveBeenCalled();
  });

  it("shows the turn's own photos to the model, at most 3, on both attempts", async () => {
    const meter = meterFake();
    const picture = (n: number) => ({ src: `https://x/${n}.jpg`, data: new Uint8Array([n]), mediaType: "image/jpeg" });
    const engine = vi.fn(async (_request: { seenImages?: readonly string[] }, deps: { callModel: (args: { system: string; text: string; attempt: 1 | 2 }) => Promise<unknown> }) => {
      await deps.callModel({ system: "s", text: "t", attempt: 1 });
      await deps.callModel({ system: "s", text: "t", attempt: 2 });
      return resultWith([{}]);
    });
    const images = [1, 2, 3, 4].map((n) => ({ src: `https://x/${n}.jpg`, label: `photo ${n}` }));
    await runSiteEdit(meter, 5, { ...input, images, pictures: [picture(9), ...[1, 2, 3, 4].map(picture)] }, { runEditorAgentTurn: engine as never });
    // A picture that isn't one of the turn's photos is never sent.
    expect(engine.mock.calls[0]![0].seenImages).toEqual(["https://x/1.jpg", "https://x/2.jpg", "https://x/3.jpg"]);
    for (const [args] of vi.mocked(meter.model).mock.calls) expect(args.images).toEqual([1, 2, 3].map((n) => ({ data: new Uint8Array([n]), mediaType: "image/jpeg" })));
    expect(meter.model).toHaveBeenCalledTimes(2);
  });

  it("settles with changed=false when nothing applied", async () => {
    const meter = meterFake();
    await runSiteEdit(meter, 5, input, { runEditorAgentTurn: vi.fn(async () => resultWith([])) });
    expect(meter.settle).toHaveBeenCalledWith({ changed: false });
  });

  it("photos to pick count as a change: the point is kept", async () => {
    const meter = meterFake();
    await runSiteEdit(meter, 5, input, { runEditorAgentTurn: vi.fn(async () => ({ ...(resultWith([]) as object), photoAsks: [{}] }) as never) });
    expect(meter.settle).toHaveBeenCalledWith({ changed: true });
  });

  it("keeps the point of an answer-only turn with a reply", async () => {
    const meter = meterFake();
    await runSiteEdit(meter, 5, { ...input, keepPointWithoutChange: true }, { runEditorAgentTurn: vi.fn(async () => resultWith([])) });
    expect(meter.settle).toHaveBeenCalledWith({ changed: true });
  });

  it("refunds an answer-only turn with an empty reply", async () => {
    const meter = meterFake();
    const empty = vi.fn(async () => ({ applied: [], photoAsks: [], reply: "  " }) as never);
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

  it("a smart turn whose answer has invalid code makes exactly one model call and is refunded (no engine retry)", async () => {
    const hero = { id: "s-hero", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "n-root", type: "section", props: {}, children: [] }] } as never;
    const schema = { name: { ar: "قسم", en: "Section" }, settings: [] };
    const scriptFile = joinSectionFile({ source: "<div><script>alert(1)</script></div>", css: "", schema });
    const smartInput = {
      message: "add a section",
      uiLocale: "en",
      contentLocale: "ar",
      target: { kind: "page", sectionId: "s-hero" },
      section: hero,
      outline: [{ id: "s-hero", name: "Hero", kind: "tree" }],
      history: [],
      store: { name: "Store", defaultLocale: "ar", locales: ["ar", "en"] },
      allowCode: true,
      content: buildAgentContent({ target: { kind: "page", sectionId: "s-hero" }, section: hero, outlineIds: ["s-hero"] })!,
      tier: "smart",
      maxOutputTokens: 6000,
    } as unknown as SiteEditInput;
    const bad = { reply: "Added", ops: [{ op: "add_code_section", sectionId: null, nodeId: null, after: null, to: null, file: scriptFile, name: null, prop: null, src: null, ar: null, en: null, breakpoint: null, device: null, styleJson: null, css: null, href: null, settingsJson: null, blocksJson: null, editsJson: null, kit: null }] };
    for (const [tier, calls] of [["smart", 1], ["fast", 2]] as const) {
      const meter = meterFake();
      (meter.model as unknown as ReturnType<typeof vi.fn>).mockImplementation(async () => bad);
      const out = await runSiteEdit(meter, 5, { ...smartInput, tier });
      expect(meter.model).toHaveBeenCalledTimes(calls);
      expect(out).toMatchObject({ ok: true, result: { applied: [], rejected: [{ code: "invalid_code" }], modelCalls: calls } });
      expect(meter.settle).toHaveBeenCalledWith({ changed: false });
    }
  });

  it("emits steps in order and reply deltas that join to the final reply", async () => {
    const meter = meterFake();
    (meter.model as unknown as ReturnType<typeof vi.fn>).mockImplementation((async (args: { onPartial: (p: unknown) => void }) => {
      args.onPartial({ reply: "The t" });
      args.onPartial({ reply: "The title" });
      args.onPartial({ reply: "Now" });
      return { reply: "The title", ops: [] };
    }) as never);
    const engine = vi.fn(async (_req: unknown, deps: { callModel: (a: { system: string; text: string; attempt: 1 | 2 }) => Promise<unknown> }) => {
      await deps.callModel({ system: "s", text: "t", attempt: 1 });
      await deps.callModel({ system: "s", text: "t2", attempt: 2 });
      return resultWith([]);
    });
    const events: Array<{ type: string; key?: string; text?: string }> = [];
    await runSiteEdit(meter, 5, input, { runEditorAgentTurn: engine as never }, (e) => events.push(e));
    expect(events.filter((e) => e.type === "step").map((e) => e.key)).toEqual(["writing", "checking", "fixing", "checking"]);
    expect(events.slice(1, 3).map((e) => e.text).join("")).toBe("The title");
  });
});
