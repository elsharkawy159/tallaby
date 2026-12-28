import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createAiMeter, type AiMeterDeps } from "./meter.server";

const FEATURE = "editor_agent";
const ENV = "TEST_METER_DAILY_LIMIT";

function fakes(over: Partial<AiMeterDeps> = {}) {
  const deps = {
    getBillingState: vi.fn(async () => ({ billingLive: true })),
    isPaidSeller: vi.fn(async () => false),
    checkDailyCap: vi.fn(async () => ({ allowed: true, remaining: 7 })),
    checkDailySpend: vi.fn(async () => ({ allowed: true })),
    claimAiCredits: vi.fn(async () => ({ ok: true as const, reference: "ref-1" })),
    refundAiCredit: vi.fn(async () => undefined),
    getAiCreditStatus: vi.fn(async () => ({ total: 42 })),
    logAiUsage: vi.fn(async () => undefined),
    streamStructured: vi.fn(async () => ({ object: { a: 1 }, usage: {}, modelId: "m", cached: false })),
    ...over,
  };
  return deps as typeof deps & AiMeterDeps;
}
const make = (deps: AiMeterDeps) => createAiMeter({ sellerId: "s1", storeId: "st1", feature: FEATURE, dailyLimitEnv: ENV }, deps);

afterEach(() => {
  delete process.env[ENV];
  delete process.env.AI_DAILY_SPEND_CAP_MICRO_USD;
  delete process.env.AI_DAILY_SPEND_CAP_PRO_MICRO_USD;
  vi.restoreAllMocks();
});

describe("open: daily spend cap", () => {
  it("blocks over the cap, logs spend_cap and never claims", async () => {
    const deps = fakes({ checkDailySpend: vi.fn(async () => ({ allowed: false })) });
    expect(await make(deps).open()).toEqual({ ok: false, error: "aiDailyLimit" });
    expect(deps.logAiUsage).toHaveBeenCalledWith(expect.objectContaining({ sellerId: "s1", feature: FEATURE, status: "blocked", errorCode: "spend_cap", refId: "st1" }));
    expect(deps.claimAiCredits).not.toHaveBeenCalled();
  });

  it("skips the dollar check when the count cap already blocks", async () => {
    const deps = fakes({ checkDailyCap: vi.fn(async () => ({ allowed: false, remaining: 0 })) });
    await make(deps).open();
    expect(deps.checkDailySpend).not.toHaveBeenCalled();
  });

  it("uses $1 by default, $5 for Pro, valid env values, else the defaults", async () => {
    const free = fakes();
    await make(free).open();
    expect(free.checkDailySpend).toHaveBeenLastCalledWith("s1", 1_000_000);
    const pro = fakes({ isPaidSeller: vi.fn(async () => true) });
    await make(pro).open();
    expect(pro.checkDailySpend).toHaveBeenLastCalledWith("s1", 5_000_000);

    process.env.AI_DAILY_SPEND_CAP_MICRO_USD = "250000";
    process.env.AI_DAILY_SPEND_CAP_PRO_MICRO_USD = "900000";
    await make(free).open();
    expect(free.checkDailySpend).toHaveBeenLastCalledWith("s1", 250_000);
    await make(pro).open();
    expect(pro.checkDailySpend).toHaveBeenLastCalledWith("s1", 900_000);

    process.env.AI_DAILY_SPEND_CAP_MICRO_USD = "abc";
    process.env.AI_DAILY_SPEND_CAP_PRO_MICRO_USD = "-1";
    await make(free).open();
    expect(free.checkDailySpend).toHaveBeenLastCalledWith("s1", 1_000_000);
    await make(pro).open();
    expect(pro.checkDailySpend).toHaveBeenLastCalledWith("s1", 5_000_000);
  });

  it("fails closed when the spend read throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const deps = fakes({ checkDailySpend: vi.fn(async () => { throw new Error("db down"); }) });
    expect(await make(deps).open()).toEqual({ ok: false, error: "generic" });
    expect(deps.claimAiCredits).not.toHaveBeenCalled();
  });
});

describe("open", () => {
  it("blocks at the daily cap and logs it", async () => {
    const deps = fakes({ checkDailyCap: vi.fn(async () => ({ allowed: false, remaining: 0 })) });
    expect(await make(deps).open()).toEqual({ ok: false, error: "aiDailyLimit" });
    expect(deps.logAiUsage).toHaveBeenCalledWith(expect.objectContaining({ sellerId: "s1", feature: FEATURE, status: "blocked", errorCode: "daily_limit", refId: "st1" }));
  });

  it("uses the env limit when it is an integer >= 0, else 60, and x10 on Pro", async () => {
    const deps = fakes();
    await make(deps).open();
    expect(deps.checkDailyCap).toHaveBeenLastCalledWith("s1", FEATURE, 60);
    process.env[ENV] = "25";
    await make(deps).open();
    expect(deps.checkDailyCap).toHaveBeenLastCalledWith("s1", FEATURE, 25);
    process.env[ENV] = "0";
    await make(deps).open();
    expect(deps.checkDailyCap).toHaveBeenLastCalledWith("s1", FEATURE, 0);
    process.env[ENV] = "abc";
    await make(deps).open();
    expect(deps.checkDailyCap).toHaveBeenLastCalledWith("s1", FEATURE, 60);
    process.env[ENV] = "-3";
    await make(deps).open();
    expect(deps.checkDailyCap).toHaveBeenLastCalledWith("s1", FEATURE, 60);

    const pro = fakes({ isPaidSeller: vi.fn(async () => true) });
    process.env[ENV] = "25";
    await make(pro).open();
    expect(pro.checkDailyCap).toHaveBeenLastCalledWith("s1", FEATURE, 250);
  });

  it("ignores the Pro plan before the USD switch", async () => {
    const deps = fakes({ getBillingState: vi.fn(async () => ({ billingLive: false })), isPaidSeller: vi.fn(async () => true) });
    await make(deps).open();
    expect(deps.isPaidSeller).not.toHaveBeenCalled();
    expect(deps.checkDailyCap).toHaveBeenLastCalledWith("s1", FEATURE, 60);
  });

  it("returns the remaining calls", async () => {
    expect(await make(fakes()).open()).toEqual({ ok: true, remaining: 7 });
  });

  it("fails closed when the cap can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const deps = fakes({ checkDailyCap: vi.fn(async () => { throw new Error("no table"); }) });
    expect(await make(deps).open()).toEqual({ ok: false, error: "generic" });
  });

  it("fails closed when billing can't be read", async () => {
    const deps = fakes({ getBillingState: vi.fn(async () => { throw new Error("x"); }) });
    expect(await make(deps).open()).toEqual({ ok: false, error: "generic" });
    expect(deps.checkDailyCap).not.toHaveBeenCalled();
  });
});

describe("charge", () => {
  it("claims nothing before the USD switch, and creditsLeft is null", async () => {
    const deps = fakes({ getBillingState: vi.fn(async () => ({ billingLive: false })) });
    const meter = make(deps);
    await meter.open();
    expect(await meter.charge()).toEqual({ ok: true });
    expect(deps.claimAiCredits).not.toHaveBeenCalled();
    expect(await meter.creditsLeft()).toBeNull();
    expect(deps.getAiCreditStatus).not.toHaveBeenCalled();
  });

  it("claims the priced points once live", async () => {
    const deps = fakes();
    const meter = make(deps);
    await meter.open();
    expect(await meter.charge()).toEqual({ ok: true });
    expect(deps.claimAiCredits).toHaveBeenCalledWith("s1", FEATURE, expect.any(Number));
    expect(await meter.creditsLeft()).toBe(42);
  });

  it("takes explicit points and feature", async () => {
    const deps = fakes();
    const meter = make(deps);
    await meter.open();
    await meter.charge(3, "other_feature");
    expect(deps.claimAiCredits).toHaveBeenCalledWith("s1", "other_feature", 3);
  });

  it("returns aiNoCredits and logs when the claim is refused", async () => {
    const deps = fakes({ claimAiCredits: vi.fn(async () => ({ ok: false as const })) });
    const meter = make(deps);
    await meter.open();
    expect(await meter.charge(1)).toEqual({ ok: false, error: "aiNoCredits" });
    expect(deps.logAiUsage).toHaveBeenCalledWith(expect.objectContaining({ status: "blocked", errorCode: "no_credits", refId: "st1" }));
  });

  it("returns generic when the claim throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const deps = fakes({ claimAiCredits: vi.fn(async () => { throw new Error("db"); }) });
    const meter = make(deps);
    await meter.open();
    expect(await meter.charge(1)).toEqual({ ok: false, error: "generic" });
  });

  it("creditsLeft is null when the read fails", async () => {
    const deps = fakes({ getAiCreditStatus: vi.fn(async () => { throw new Error("x"); }) });
    const meter = make(deps);
    await meter.open();
    expect(await meter.creditsLeft()).toBeNull();
  });
});

describe("refund and settle", () => {
  async function charged(deps: AiMeterDeps) {
    const meter = make(deps);
    await meter.open();
    await meter.charge(2);
    return meter;
  }

  it("refund() twice refunds once", async () => {
    const deps = fakes();
    const meter = await charged(deps);
    await meter.refund();
    await meter.refund();
    expect(deps.refundAiCredit).toHaveBeenCalledTimes(1);
    expect(deps.refundAiCredit).toHaveBeenCalledWith("s1", "ref-1");
  });

  it("refund without a claim does nothing", async () => {
    const deps = fakes();
    await make(deps).refund();
    expect(deps.refundAiCredit).not.toHaveBeenCalled();
  });

  it("settle with changed:false refunds and keeps 0", async () => {
    const deps = fakes();
    const meter = await charged(deps);
    await meter.model({ schema: z.object({ a: z.number() }), system: "s", text: "t", maxOutputTokens: 10 });
    expect(await meter.settle({ changed: false })).toBe(0);
    expect(deps.refundAiCredit).toHaveBeenCalledTimes(1);
  });

  it("settle with changed:true keeps the price when a call was live (2 calls, 1 cached)", async () => {
    let n = 0;
    const deps = fakes({ streamStructured: vi.fn(async () => ({ object: { a: 1 }, usage: {}, modelId: "m", cached: ++n === 1 })) as never });
    const meter = await charged(deps);
    const args = { schema: z.object({ a: z.number() }), system: "s", text: "t", maxOutputTokens: 10 };
    await meter.model(args);
    await meter.model(args);
    expect(meter.calls).toBe(2);
    expect(meter.cachedCalls).toBe(1);
    expect(await meter.settle({ changed: true })).toBe(2);
    expect(deps.refundAiCredit).not.toHaveBeenCalled();
  });

  it("settle refunds when every call was cached (2 of 2)", async () => {
    const deps = fakes({ streamStructured: vi.fn(async () => ({ object: { a: 1 }, usage: {}, modelId: "m", cached: true })) as never });
    const meter = await charged(deps);
    const args = { schema: z.object({ a: z.number() }), system: "s", text: "t", maxOutputTokens: 10 };
    await meter.model(args);
    await meter.model(args);
    expect(await meter.settle({ changed: true })).toBe(0);
    expect(deps.refundAiCredit).toHaveBeenCalledTimes(1);
  });

  it("refund after settle does not return points twice", async () => {
    const deps = fakes();
    const meter = await charged(deps);
    await meter.settle({ changed: false });
    await meter.refund();
    expect(deps.refundAiCredit).toHaveBeenCalledTimes(1);
  });

  it("a model error then refund (finally path) refunds once", async () => {
    const deps = fakes({ streamStructured: vi.fn(async () => { throw new Error("boom"); }) as never });
    const meter = await charged(deps);
    await expect(meter.model({ schema: z.object({ a: z.number() }), system: "s", text: "t", maxOutputTokens: 10 })).rejects.toThrow("boom");
    await meter.refund();
    expect(deps.refundAiCredit).toHaveBeenCalledTimes(1);
  });
});

describe("model", () => {
  it("sends photos after the text at the low resolution; a call without photos is unchanged", async () => {
    const deps = fakes();
    const meter = make(deps);
    const args = { schema: z.object({ a: z.number() }), system: "s", text: "t", maxOutputTokens: 10 };
    const data = new Uint8Array([1, 2]);
    await meter.model({ ...args, images: [{ data, mediaType: "image/jpeg" }] });
    await meter.model(args);
    const calls = vi.mocked(deps.streamStructured).mock.calls.map(([options]) => options);
    expect(calls[0]).toMatchObject({ mediaResolution: "low", content: [{ type: "text", text: "t" }, { type: "image", data, mediaType: "image/jpeg" }] });
    expect(calls[1]!.content).toEqual([{ type: "text", text: "t" }]);
    expect(calls[1]).not.toHaveProperty("mediaResolution");
  });

  it("fills the fixed streamStructured options", async () => {
    const deps = fakes();
    const meter = make(deps);
    const schema = z.object({ a: z.number() });
    const out = await meter.model({ schema, system: "SYS", text: "TXT", maxOutputTokens: 123 });
    expect(out).toEqual({ a: 1 });
    expect(deps.streamStructured).toHaveBeenCalledWith({
      feature: FEATURE,
      messageLog: false,
      refId: "st1",
      sellerId: "s1",
      tier: "fast",
      schema,
      system: "SYS",
      content: [{ type: "text", text: "TXT" }],
      thinkingLevel: "minimal",
      maxOutputTokens: 123,
      cacheMs: 600000,
    });
  });

  it("passes abortSignal and onPartial to streamStructured", async () => {
    const deps = fakes();
    const abortSignal = new AbortController().signal;
    const onPartial = vi.fn();
    const meter = createAiMeter({ sellerId: "s1", storeId: "st1", feature: FEATURE, dailyLimitEnv: ENV, abortSignal }, deps);
    await meter.model({ schema: z.object({ a: z.number() }), system: "s", text: "t", maxOutputTokens: 1, onPartial });
    expect(deps.streamStructured).toHaveBeenCalledWith(expect.objectContaining({ abortSignal, onPartial }));
  });

  it("takes a feature override", async () => {
    const deps = fakes();
    await make(deps).model({ schema: z.object({}), system: "s", text: "t", maxOutputTokens: 1, feature: "f2" });
    expect(deps.streamStructured).toHaveBeenCalledWith(expect.objectContaining({ feature: "f2" }));
  });

  it("passes the smart tier when asked", async () => {
    const deps = fakes();
    await make(deps).model({ schema: z.object({}), system: "s", text: "t", maxOutputTokens: 1, tier: "smart" });
    expect(deps.streamStructured).toHaveBeenCalledWith(expect.objectContaining({ tier: "smart" }));
  });
});
