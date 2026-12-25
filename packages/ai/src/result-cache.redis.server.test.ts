import { beforeEach, describe, expect, it, vi } from "vitest"
import { MockLanguageModelV4 } from "ai/test"
import { z } from "zod"

/** The answer cache with Redis on: a Map stands in for the JSON store, so values really go through JSON. */
const redis = vi.hoisted(() => ({ on: true, store: new Map<string, string>() }))
vi.mock("@workspace/redis", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/redis")>()),
  cacheRedisConfigured: () => redis.on,
  readJson: async (key: string) => (redis.store.has(key) ? JSON.parse(redis.store.get(key)!) : undefined),
  writeJson: async (key: string, value: unknown) => void redis.store.set(key, JSON.stringify(value)),
}))
vi.mock("./usage.server", () => ({ logAiUsage: async () => {} }))
vi.mock("./providers.server", () => ({ google: () => () => { throw new Error("no real model in tests") } }))

const { generateStructured } = await import("./generate.server")
const { clearResultCache, readSharedResult, writeSharedResult } = await import("./result-cache.server")

const ref = { key: "sha", sellerId: "seller-1", feature: "autofill", shape: "s1" }

beforeEach(() => {
  redis.on = true
  redis.store.clear()
  clearResultCache()
  vi.useRealTimers()
})

describe("shared results", () => {
  it("answers from Redis after a restart, for the time that was left", async () => {
    vi.useFakeTimers({ now: 0 })
    await writeSharedResult(ref, { title: "x" }, 1000)
    clearResultCache()
    vi.advanceTimersByTime(600)
    expect(await readSharedResult(ref)).toEqual({ title: "x" })
    vi.advanceTimersByTime(400)
    expect(await readSharedResult(ref)).toBeUndefined()
  })

  it("puts the seller and the feature in the key, and never answers another seller", async () => {
    await writeSharedResult(ref, "mine", 60_000)
    expect([...redis.store.keys()][0]).toMatch(/:v1:ai:seller-1:autofill:[0-9a-f]{64}$/)
    clearResultCache()
    expect(await readSharedResult({ ...ref, sellerId: "seller-2" })).toBeUndefined()
    expect(await readSharedResult({ ...ref, shape: "s2" })).toBeUndefined()
    expect(await readSharedResult(ref)).toBe("mine")
  })

  it("stays in memory only with Redis off, without a seller or without a known shape", async () => {
    await writeSharedResult({ ...ref, sellerId: "" }, 1, 60_000)
    await writeSharedResult({ ...ref, shape: null }, 1, 60_000)
    redis.on = false
    await writeSharedResult(ref, 1, 60_000)
    expect(redis.store.size).toBe(0)
    expect(await readSharedResult(ref)).toBe(1)
  })
})

describe("generateStructured with Redis on", () => {
  let calls = 0
  const ask = (sellerId: string, schema: z.ZodType = z.object({ title: z.string() })) =>
    generateStructured({
      feature: "test",
      sellerId,
      schema,
      system: "rules",
      content: [{ type: "text", text: "a red mug" }],
      tier: "fast",
      cacheMs: 60_000,
      model: () => {
        calls++
        return new MockLanguageModelV4({
          doGenerate: {
            content: [{ type: "text", text: '{"title":"Red mug"}' }],
            finishReason: { unified: "stop", raw: "STOP" },
            usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: undefined }, outputTokens: { total: 1, text: 1, reasoning: undefined } },
            warnings: [],
          },
        })
      },
    })

  beforeEach(() => {
    calls = 0
  })

  it("pays once across a restart, but once per seller for the same input", async () => {
    const first = await ask("seller-1")
    clearResultCache()
    expect(await ask("seller-1")).toEqual({ object: first.object, modelId: first.modelId, usage: {}, cached: true })
    expect(calls).toBe(1)
    clearResultCache()
    expect((await ask("seller-2")).cached).toBeUndefined()
    expect(calls).toBe(2)
  })

  it("asks again when a deploy changed the answer's schema", async () => {
    await ask("seller-1")
    clearResultCache()
    await ask("seller-1", z.object({ title: z.string(), note: z.string().optional() }))
    expect(calls).toBe(2)
  })
})
