import { beforeEach, describe, expect, it, vi } from "vitest"
import { APICallError, RetryError } from "ai"
import { MockLanguageModelV4 } from "ai/test"
import { simulateReadableStream } from "ai"
import { z } from "zod"
import type { AiChoice } from "./choice"

const logs: Array<Record<string, unknown>> = []
vi.mock("./usage.server", () => ({ logAiUsage: async (row: Record<string, unknown>) => void logs.push(row) }))
const messages: Array<Record<string, unknown>> = []
vi.mock("./messages.server", () => ({
  logAiMessage: async (row: Record<string, unknown>) => {
    messages.push(row)
    return "message-1"
  },
}))
vi.mock("./providers.server", () => ({ languageModel: () => { throw new Error("no real model in tests") } }))
let choice: AiChoice = "gemini"
vi.mock("./choice.server", async () => {
  const { modelChainForTier } = await import("./models")
  return { resolveModelChain: async (tier: "fast" | "smart") => modelChainForTier(tier, process.env, choice) }
})

const { aiErrorKind, generateStructured, streamStructured } = await import("./generate.server")
const { clearResultCache } = await import("./result-cache.server")

const schema = z.object({ title: z.string() })

const result = (text: string) => ({
  content: [{ type: "text" as const, text }],
  finishReason: { unified: "stop" as const, raw: "STOP" },
  usage: {
    inputTokens: { total: 2000, noCache: 1000, cacheRead: 1000, cacheWrite: undefined },
    outputTokens: { total: 300, text: 300, reasoning: undefined },
  },
  warnings: [],
})

const streamed = (text: string, parts = 3) => {
  const step = Math.ceil(text.length / parts)
  const deltas = Array.from({ length: parts }, (_, i) => text.slice(i * step, (i + 1) * step)).filter(Boolean)
  const done = result(text)
  return {
    stream: simulateReadableStream({
      chunks: [
        { type: "stream-start" as const, warnings: [] },
        { type: "text-start" as const, id: "t" },
        ...deltas.map((delta) => ({ type: "text-delta" as const, id: "t", delta })),
        { type: "text-end" as const, id: "t" },
        { type: "finish" as const, finishReason: done.finishReason, usage: done.usage },
      ],
    }),
  }
}

const base = {
  feature: "test",
  sellerId: "seller-1",
  schema,
  busyRetryDelayMs: 0,
  system: "rules",
  content: [{ type: "text" as const, text: "a red mug" }],
}

describe("the message log", () => {
  beforeEach(() => {
    messages.length = 0
    clearResultCache()
    delete process.env.AI_MODEL_SMART
    delete process.env.AI_MODEL_FALLBACKS
    choice = "gemini"
  })
  const good = () => new MockLanguageModelV4({ doGenerate: async () => result('{"title":"Mug"}') })
  const bad = () => new MockLanguageModelV4({ doGenerate: async () => { throw new Error("boom") } })

  it("logs the answer once, with files counted and never saved", async () => {
    const content = [...base.content, { type: "image" as const, data: new Uint8Array([1, 2]), mediaType: "image/png" }]
    const { messageId } = await generateStructured({ ...base, content, tier: "fast", model: good })
    expect(messageId).toBe("message-1")
    expect(messages).toEqual([expect.objectContaining({ sellerId: "seller-1", status: "ok", request: "a red mug", response: '{"title":"Mug"}', mediaCount: 1, cached: false })])
    expect(JSON.stringify(messages)).not.toContain("rules")
  })

  it("uses the seller's own words and the store when given, and marks a cached answer", async () => {
    const options = { ...base, tier: "fast" as const, model: good, cacheMs: 60_000, messageLog: { request: "my words", storeId: "store-1" } }
    await generateStructured(options)
    await generateStructured(options)
    expect(messages.map((m) => [m.request, m.storeId, m.cached])).toEqual([["my words", "store-1", false], ["my words", "store-1", true]])
  })

  it("logs one failed row after every model failed, and nothing when told not to or when stopped", async () => {
    await expect(generateStructured({ ...base, tier: "fast", model: bad })).rejects.toThrow()
    expect(messages).toEqual([expect.objectContaining({ status: "error", response: null, model: null })])
    messages.length = 0
    const off = await generateStructured({ ...base, tier: "fast", model: good, messageLog: false })
    expect(off).not.toHaveProperty("messageId")
    const stopped = new AbortController()
    stopped.abort()
    await expect(generateStructured({ ...base, tier: "fast", model: good, abortSignal: stopped.signal })).rejects.toThrow()
    expect(messages).toEqual([])
  })
})

describe("generateStructured", () => {
  beforeEach(() => {
    logs.length = 0
    clearResultCache()
    delete process.env.AI_MODEL_SMART
    delete process.env.AI_MODEL_FALLBACKS
    delete process.env.ANTHROPIC_API_KEY
    choice = "gemini"
  })

  it("asks the chosen Claude model first and falls back to Gemini when it fails", async () => {
    process.env.ANTHROPIC_API_KEY = "test"
    choice = "claude_sonnet"
    const noCredit = new APICallError({ message: "Your credit balance is too low", url: "", requestBodyValues: {}, statusCode: 400, isRetryable: false })
    const settings: Array<Record<string, unknown>> = []
    const out = await generateStructured({
      ...base,
      tier: "fast",
      thinkingLevel: "minimal",
      model: (id) =>
        new MockLanguageModelV4({
          doGenerate: async (call) => {
            settings.push({ id, temperature: call.temperature, anthropic: call.providerOptions?.anthropic, google: Boolean(call.providerOptions?.google) })
            if (id === "claude-sonnet-5-6") throw noCredit
            return result('{"title":"ok"}')
          },
        }),
    })
    expect(out.modelId).toBe("gemini-3.1-flash-lite")
    expect(settings).toEqual([
      { id: "claude-sonnet-5-6", temperature: undefined, anthropic: { structuredOutputMode: "outputFormat", thinking: { type: "adaptive" }, effort: "low" }, google: false },
      { id: "gemini-3.1-flash-lite", temperature: 0.4, anthropic: undefined, google: true },
    ])
    expect(logs).toMatchObject([
      { status: "error", model: "claude-sonnet-5-6", errorCode: "APICallError_400" },
      { status: "ok", model: "gemini-3.1-flash-lite" },
    ])
  })

  it("asks Haiku again in the loose JSON mode when the schema is too big, and remembers it", async () => {
    process.env.ANTHROPIC_API_KEY = "test"
    choice = "claude_haiku"
    const big = z.object({ title: z.string(), note: z.string().nullable() })
    const tooBig = new APICallError({ message: "The compiled grammar is too large", url: "", requestBodyValues: {}, statusCode: 400, isRetryable: false })
    const modes: unknown[] = []
    const ask = () =>
      generateStructured({
        ...base,
        schema: big,
        tier: "fast",
        model: () =>
          new MockLanguageModelV4({
            doGenerate: async (call) => {
              const mode = call.providerOptions?.anthropic?.structuredOutputMode
              modes.push(mode)
              if (mode === "outputFormat") throw tooBig
              return result('{"title":"ok"}')
            },
          }),
      })
    expect(await ask()).toMatchObject({ modelId: "claude-haiku-5-5", object: { title: "ok", note: null } })
    await ask()
    expect(modes).toEqual(["outputFormat", "jsonTool", "jsonTool"])
    expect(logs).toMatchObject([{ status: "ok" }, { status: "ok" }])
  })

  it("never serves the other AI's cached answer after a switch", async () => {
    process.env.ANTHROPIC_API_KEY = "test"
    const ask = () =>
      generateStructured({
        ...base,
        tier: "fast",
        cacheMs: 60_000,
        model: (id) => new MockLanguageModelV4({ doGenerate: result(JSON.stringify({ title: id })) }),
      })
    expect((await ask()).object.title).toBe("gemini-3.1-flash-lite")
    choice = "claude_haiku"
    expect(await ask()).toMatchObject({ object: { title: "claude-haiku-5-5" }, modelId: "claude-haiku-5-5" })
    expect(await ask()).toMatchObject({ cached: true, modelId: "claude-haiku-5-5" })
  })

  it("returns the parsed object and logs usage with cost", async () => {
    const model = new MockLanguageModelV4({ doGenerate: result('{"title":"Red mug"}') })
    const out = await generateStructured({ ...base, tier: "fast", model: () => model })
    expect(out.object).toEqual({ title: "Red mug" })
    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({
      status: "ok",
      model: "gemini-3.1-flash-lite",
      inputTokens: 2000,
      cachedInputTokens: 1000,
      outputTokens: 300,
      costMicroUsd: 1000 * 0.25 + 1000 * 0.025 + 300 * 1.5,
    })
  })

  it("writes the refId on every usage row, ok or error", async () => {
    const ok = new MockLanguageModelV4({ doGenerate: result('{"title":"Red mug"}') })
    await generateStructured({ ...base, tier: "fast", refId: "build-1", model: () => ok })
    expect(logs.at(-1)).toMatchObject({ status: "ok", refId: "build-1" })
    const bad = new MockLanguageModelV4({ doGenerate: result('{"nope":1}') })
    await expect(generateStructured({ ...base, tier: "fast", refId: "build-1", model: () => bad, content: [{ type: "text", text: "other" }] })).rejects.toThrow()
    expect(logs.every((row) => row.refId === "build-1")).toBe(true)
    logs.length = 0
    await generateStructured({ ...base, tier: "fast", model: () => ok, content: [{ type: "text", text: "no ref" }] })
    expect(logs[0]).toMatchObject({ refId: null })
  })

  it("logs an error and rethrows when the output does not match the schema", async () => {
    const model = new MockLanguageModelV4({ doGenerate: result('{"nope":1}') })
    await expect(generateStructured({ ...base, tier: "fast", model: () => model })).rejects.toThrow()
    expect(logs.at(-1)).toMatchObject({ status: "error" })
  })

  it("logs the tokens, the cost and the reason of an answer cut off at the limit: the provider bills it", async () => {
    process.env.AI_MODEL_FALLBACKS = ""
    const cutOff = { ...result('{"title":"a red m'), finishReason: { unified: "length" as const, raw: "MAX_TOKENS" } }
    await expect(generateStructured({ ...base, tier: "fast", model: () => new MockLanguageModelV4({ doGenerate: async () => cutOff }) })).rejects.toThrow()
    expect(logs).toMatchObject([
      { status: "error", errorCode: "NoObjectGeneratedError_length", inputTokens: 2000, cachedInputTokens: 1000, outputTokens: 300, costMicroUsd: 725 },
    ])
  })

  it("retries once on the smart tier when it is a different model", async () => {
    process.env.AI_MODEL_SMART = "gemini-3.8-flash"
    process.env.AI_MODEL_FALLBACKS = ""
    const models: string[] = []
    const out = await generateStructured({
      ...base,
      tier: "fast",
      model: (id) => {
        models.push(id)
        return new MockLanguageModelV4({ doGenerate: result(id === "gemini-3.8-flash" ? '{"title":"ok"}' : "not json") })
      },
    })
    expect(models).toEqual(["gemini-3.1-flash-lite", "gemini-3.8-flash"])
    expect(out).toMatchObject({ object: { title: "ok" }, modelId: "gemini-3.8-flash" })
    expect(logs.map((l) => l.status)).toEqual(["error", "ok"])
  })

  it("falls back to the next cheap model when the first is overloaded", async () => {
    const models: string[] = []
    const out = await generateStructured({
      ...base,
      tier: "fast",
      model: (id) => {
        models.push(id)
        return new MockLanguageModelV4({
          doGenerate: async () => {
            if (id === "gemini-3.1-flash-lite") throw busyError()
            return result('{"title":"ok"}')
          },
        })
      },
    })
    // One wait-and-retry on the cheapest model, then the next model.
    expect(models).toEqual(["gemini-3.1-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite"])
    expect(out.modelId).toBe("gemini-3.5-flash-lite")
    expect(logs).toMatchObject([
      { status: "error", model: "gemini-3.1-flash-lite", errorCode: "APICallError_503" },
      { status: "error", model: "gemini-3.1-flash-lite", errorCode: "APICallError_503" },
      { status: "ok", model: "gemini-3.5-flash-lite" },
    ])
  })

  it("answers from the cheapest model when its retry after a busy error works", async () => {
    let calls = 0
    const out = await generateStructured({
      ...base,
      tier: "fast",
      model: () =>
        new MockLanguageModelV4({
          doGenerate: async () => {
            if (calls++ === 0) throw busyError()
            return result('{"title":"ok"}')
          },
        }),
    })
    expect(out.modelId).toBe("gemini-3.1-flash-lite")
    expect(logs.map((l) => l.status)).toEqual(["error", "ok"])
  })

  it("does not retry the same model after a non-busy error", async () => {
    const models: string[] = []
    await generateStructured({
      ...base,
      tier: "fast",
      model: (id) => {
        models.push(id)
        return new MockLanguageModelV4({ doGenerate: result(id === "gemini-3.1-flash-lite" ? "not json" : '{"title":"ok"}') })
      },
    })
    expect(models).toEqual(["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"])
  })

  it("returns a cached answer for the same input, without a model call or a usage row", async () => {
    let calls = 0
    const model = () => {
      calls++
      return new MockLanguageModelV4({ doGenerate: result('{"title":"Red mug"}') })
    }
    const first = await generateStructured({ ...base, tier: "fast", cacheMs: 60_000, model })
    const second = await generateStructured({ ...base, tier: "fast", cacheMs: 60_000, model })
    expect(second).toMatchObject({ object: first.object, cached: true })
    expect(calls).toBe(1)
    expect(logs).toHaveLength(1)
    // Different input, or another seller: a real call.
    await generateStructured({ ...base, tier: "fast", cacheMs: 60_000, model, content: [{ type: "text", text: "a blue mug" }] })
    await generateStructured({ ...base, tier: "fast", cacheMs: 60_000, model, sellerId: "seller-2" })
    expect(calls).toBe(3)
  })

  it("does not cache without cacheMs", async () => {
    let calls = 0
    const model = () => {
      calls++
      return new MockLanguageModelV4({ doGenerate: result('{"title":"Red mug"}') })
    }
    await generateStructured({ ...base, tier: "fast", model })
    await generateStructured({ ...base, tier: "fast", model })
    expect(calls).toBe(2)
  })

  it("sends the media resolution and thinking level asked for", async () => {
    const model = new MockLanguageModelV4({ doGenerate: result('{"title":"ok"}') })
    await generateStructured({ ...base, tier: "fast", model: () => model, mediaResolution: "low", thinkingLevel: "minimal" })
    expect(model.doGenerateCalls[0]?.providerOptions?.google).toMatchObject({
      mediaResolution: "MEDIA_RESOLUTION_LOW",
      thinkingConfig: { thinkingLevel: "minimal" },
    })
  })

  it("tries every model once, then rethrows the last error", async () => {
    const models: string[] = []
    const call = generateStructured({
      ...base,
      tier: "fast",
      model: (id) => {
        models.push(id)
        return new MockLanguageModelV4({ doGenerate: async () => { throw busyError() } })
      },
    })
    await expect(call).rejects.toSatisfy((error) => aiErrorKind(error) === "busy")
    expect(models).toEqual(["gemini-3.1-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-3.6-flash"])
  })

  it("does not start another model when the time budget is used up", async () => {
    const models: string[] = []
    const call = generateStructured({
      ...base,
      tier: "fast",
      budgetMs: 0,
      model: (id) => {
        models.push(id)
        return new MockLanguageModelV4({ doGenerate: async () => { throw busyError() } })
      },
    })
    await expect(call).rejects.toThrow()
    expect(models).toEqual(["gemini-3.1-flash-lite"])
  })
})

describe("streamStructured", () => {
  const replySchema = z.object({ reply: z.string() })
  const json = '{"reply":"Hello there, this is a longer answer"}'
  beforeEach(() => {
    logs.length = 0
    clearResultCache()
    delete process.env.AI_MODEL_SMART
    delete process.env.AI_MODEL_FALLBACKS
  })

  it("returns the same object as generateStructured and logs one ok row with cost", async () => {
    const plain = await generateStructured({
      ...base, schema: replySchema, tier: "fast",
      model: () => new MockLanguageModelV4({ doGenerate: result(json) }),
    })
    logs.length = 0
    const out = await streamStructured({
      ...base, schema: replySchema, tier: "fast",
      model: () => new MockLanguageModelV4({ doStream: async () => streamed(json) }),
    })
    expect(out.object).toEqual(plain.object)
    expect(out.modelId).toBe("gemini-3.1-flash-lite")
    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({ status: "ok", inputTokens: 2000, outputTokens: 300, costMicroUsd: 1000 * 0.25 + 1000 * 0.025 + 300 * 1.5 })
  })

  it("calls onPartial with a growing reply", async () => {
    const partials: Array<{ reply?: string }> = []
    await streamStructured({
      ...base, schema: replySchema, tier: "fast",
      onPartial: (partial) => partials.push(partial as { reply?: string }),
      model: () => new MockLanguageModelV4({ doStream: async () => streamed(json, 4) }),
    })
    expect(partials.length).toBeGreaterThanOrEqual(2)
    const replies = partials.map((p) => p.reply ?? "")
    expect(replies.at(-1)!.length).toBeGreaterThan(replies[0]!.length)
    for (let i = 1; i < replies.length; i++) expect(replies[i]!.startsWith(replies[i - 1]!)).toBe(true)
  })

  it("answers a cache hit without a model call or onPartial", async () => {
    let calls = 0
    let partials = 0
    const opts = {
      ...base, schema: replySchema, tier: "fast" as const, cacheMs: 60_000,
      onPartial: () => void partials++,
      model: () => {
        calls++
        return new MockLanguageModelV4({ doStream: async () => streamed(json) })
      },
    }
    await streamStructured(opts)
    const seen = partials
    const hit = await streamStructured(opts)
    expect(hit).toMatchObject({ cached: true, object: { reply: "Hello there, this is a longer answer" } })
    expect(calls).toBe(1)
    expect(partials).toBe(seen)
  })

  it("throws at once on an aborted signal: one model, an AbortError row, no retry", async () => {
    const models: string[] = []
    const controller = new AbortController()
    controller.abort()
    for (const fn of [streamStructured, generateStructured]) {
      models.length = 0
      logs.length = 0
      const call = fn({
        ...base, schema: replySchema, tier: "fast", abortSignal: controller.signal,
        model: (id) => {
          models.push(id)
          return new MockLanguageModelV4({ doGenerate: result(json), doStream: async () => streamed(json) })
        },
      })
      await expect(call).rejects.toSatisfy((error) => aiErrorKind(error) === "timeout" && (error as Error).name === "AbortError")
      expect(models).toHaveLength(1)
      expect(logs).toMatchObject([{ status: "error", errorCode: "AbortError" }])
    }
  })

  it("surfaces a provider error in the stream: busy retry, APICallError_503 rows, nothing printed", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {})
    try {
      // Both ways a stream fails: the request itself throws, or the stream carries an error part.
      const failures = [
        async () => { throw busyErrorWithPrompt() },
        async () => ({
          stream: simulateReadableStream({
            chunks: [{ type: "stream-start" as const, warnings: [] }, { type: "error" as const, error: busyErrorWithPrompt() }],
          }),
        }),
      ]
      for (const fail of failures) {
        logs.length = 0
        errorSpy.mockClear()
        warnSpy.mockClear()
        const models: string[] = []
        const out = await streamStructured({
          ...base, schema: replySchema, tier: "fast", content: [{ type: "text", text: "SECRET-PROMPT" }],
          model: (id) => {
            models.push(id)
            return new MockLanguageModelV4({ doStream: id === "gemini-3.1-flash-lite" ? fail : async () => streamed(json) })
          },
        })
        expect(models).toEqual(["gemini-3.1-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite"])
        expect(out.modelId).toBe("gemini-3.5-flash-lite")
        expect(logs).toMatchObject([
          { status: "error", errorCode: "APICallError_503" },
          { status: "error", errorCode: "APICallError_503" },
          { status: "ok" },
        ])
        expect(errorSpy).not.toHaveBeenCalled()
        const printed = JSON.stringify([...errorSpy.mock.calls, ...warnSpy.mock.calls], (_k, v) => (v instanceof Error ? { ...v, message: v.message } : v))
        expect(printed).not.toContain("SECRET-PROMPT")
      }
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })

  it("rethrows the provider error (busy) after the whole chain fails in the stream", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    try {
      const call = streamStructured({
        ...base, schema: replySchema, tier: "fast",
        model: () => new MockLanguageModelV4({ doStream: async () => { throw busyErrorWithPrompt() } }),
      })
      await expect(call).rejects.toSatisfy((error) => aiErrorKind(error) === "busy" && APICallError.isInstance(error))
      expect(errorSpy).not.toHaveBeenCalled()
    } finally {
      errorSpy.mockRestore()
    }
  })

  it("stops without trying the next model when aborted during the stream", async () => {
    const models: string[] = []
    const controller = new AbortController()
    await expect(
      streamStructured({
        ...base, schema: replySchema, tier: "fast", abortSignal: controller.signal,
        onPartial: () => controller.abort(),
        model: (id) => {
          models.push(id)
          return new MockLanguageModelV4({ doStream: async () => streamed(json, 4) })
        },
      }),
    ).rejects.toMatchObject({ name: "AbortError" })
    expect(models).toHaveLength(1)
    expect(logs).toMatchObject([{ status: "error", errorCode: "AbortError" }])
    // The request went out, so the stopped reply is logged with an estimated cost.
    expect(logs).toHaveLength(1)
    expect(logs[0]!.costMicroUsd as number).toBeGreaterThan(0)
    expect(logs[0]!.inputTokens as number).toBeGreaterThan(0)
    expect(logs[0]!.outputTokens as number).toBeGreaterThan(0)
  })

  it("a call stopped before any request was sent logs no cost", async () => {
    const controller = new AbortController()
    controller.abort()
    await expect(
      streamStructured({
        ...base, schema: replySchema, tier: "fast", abortSignal: controller.signal,
        model: () => new MockLanguageModelV4({ doStream: async () => streamed(json) }),
      }),
    ).rejects.toMatchObject({ name: "AbortError" })
    expect(logs).toHaveLength(1)
    expect(logs[0]!.costMicroUsd ?? 0).toBe(0)
  })
})

const busyError = () =>
  new APICallError({
    message: "This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.",
    url: "https://example.test",
    requestBodyValues: {},
    statusCode: 503,
    isRetryable: true,
  })

const busyErrorWithPrompt = () =>
  new APICallError({
    message: "This model is currently experiencing high demand.",
    url: "https://example.test",
    requestBodyValues: { contents: [{ parts: [{ text: "SECRET-PROMPT" }] }] },
    statusCode: 503,
    isRetryable: true,
  })

describe("aiErrorKind", () => {
  it("reads a busy provider, also behind a retry wrapper", () => {
    expect(aiErrorKind(busyError())).toBe("busy")
    const retry = new RetryError({ message: "Failed after 2 attempts.", reason: "maxRetriesExceeded", errors: [busyError(), busyError()] })
    expect(aiErrorKind(retry)).toBe("busy")
  })

  it("reads a timeout", () => {
    expect(aiErrorKind(new DOMException("The operation timed out.", "TimeoutError"))).toBe("timeout")
  })

  it("falls back to failed", () => {
    expect(aiErrorKind(new Error("No object generated"))).toBe("failed")
  })
})
