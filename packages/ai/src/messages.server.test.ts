import { beforeEach, describe, expect, it, vi } from "vitest"

const values = vi.fn()
let fail: unknown = null
vi.mock("@workspace/db", () => ({
  aiMessages: { id: "id" },
  db: {
    insert: () => ({
      values: (row: unknown) => {
        values(row)
        return {
          returning: async () => {
            if (fail) throw fail
            return [{ id: "m1" }]
          },
        }
      },
    }),
  },
}))

const { AI_MESSAGE_REQUEST_MAX, AI_MESSAGE_RESPONSE_MAX, logAiMessage } = await import("./messages.server")

const row = { sellerId: "s1", feature: "test", status: "ok" as const, request: "hello", response: "hi" }

beforeEach(() => {
  values.mockClear()
  fail = null
})

describe("logAiMessage", () => {
  it("saves the texts within the table's limits, without NUL characters", async () => {
    expect(await logAiMessage({ ...row, request: `a\u0000${"b".repeat(9000)}`, response: "c".repeat(9000) })).toBe("m1")
    const saved = values.mock.calls[0]![0]
    expect(saved.request).toHaveLength(AI_MESSAGE_REQUEST_MAX)
    expect(saved.request).not.toContain("\u0000")
    expect(saved.response).toHaveLength(AI_MESSAGE_RESPONSE_MAX)
    expect(saved).toMatchObject({ storeId: null, model: null, mediaCount: 0, cached: false })
  })

  it("stays quiet and returns null before the table exists", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    fail = Object.assign(new Error("query failed"), { cause: { code: "42P01" } })
    expect(await logAiMessage(row)).toBeNull()
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })

  it("never throws and never prints the text", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    fail = Object.assign(new Error("Failed query: insert ... hello"), { code: "23503" })
    expect(await logAiMessage(row)).toBeNull()
    expect(JSON.stringify(error.mock.calls)).toContain("23503")
    expect(JSON.stringify(error.mock.calls)).not.toContain("hello")
    error.mockRestore()
  })
})
