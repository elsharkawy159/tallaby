import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({ rows: [] as Array<{ key: string; enabled: boolean }>, fail: false, reads: 0 }))
vi.mock("@workspace/db", () => ({
  platformSwitches: { key: "key", enabled: "enabled" },
  db: {
    select: () => ({
      from: () => ({
        where: async () => {
          state.reads++
          if (state.fail) throw new Error("db down")
          return state.rows
        },
      }),
    }),
  },
}))
vi.mock("drizzle-orm", () => ({ inArray: () => null }))

const { clearAiChoice, getAiChoice, resolveModelChain, resolveToolModelChain } = await import("./choice.server")

const SONNET = [
  { key: "ai_claude", enabled: true },
  { key: "ai_claude_sonnet", enabled: true },
]

describe("getAiChoice", () => {
  beforeEach(() => {
    clearAiChoice()
    Object.assign(state, { rows: [], fail: false, reads: 0 })
    vi.stubEnv("AI_CHOICE", "")
    vi.stubEnv("ANTHROPIC_API_KEY", "test")
  })
  afterEach(() => vi.unstubAllEnvs())

  it("reads the switches once in 30 s, then again", async () => {
    expect(await getAiChoice(0)).toBe("gemini")
    state.rows = SONNET
    expect(await getAiChoice(29_000)).toBe("gemini")
    expect(await getAiChoice(30_000)).toBe("claude_sonnet")
    expect(state.reads).toBe(2)
  })

  it("answers Gemini when the read fails, and tries again on the next call", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined)
    state.fail = true
    expect(await getAiChoice(0)).toBe("gemini")
    Object.assign(state, { fail: false, rows: SONNET })
    expect(await getAiChoice(1)).toBe("claude_sonnet")
  })

  it("takes AI_CHOICE outside production only", async () => {
    vi.stubEnv("AI_CHOICE", "claude_haiku")
    expect(await getAiChoice(0)).toBe("claude_haiku")
    vi.stubEnv("NODE_ENV", "production")
    expect(await getAiChoice(0)).toBe("gemini")
  })

  it("runs tool loops on Haiku when Sonnet is chosen", async () => {
    state.rows = SONNET
    expect((await resolveModelChain("fast"))[0]).toBe("claude-sonnet-5-6")
    expect((await resolveToolModelChain())[0]).toBe("claude-haiku-5-5")
  })
})

describe("resolveModelChain with a fixed choice", () => {
  it("ignores Admin's choice and doesn't read it", async () => {
    clearAiChoice()
    Object.assign(state, { rows: SONNET, fail: false, reads: 0 })
    const chain = await resolveModelChain("fast", "gemini")
    expect(chain[0]).toMatch(/^gemini/)
    expect(state.reads).toBe(0)
  })
})
