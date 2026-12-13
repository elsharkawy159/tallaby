import { beforeEach, describe, expect, it, vi } from "vitest"

let rows: Array<{ total: string }> = []
let fail = false
const where = vi.fn(async () => {
  if (fail) throw new Error("db down")
  return rows
})
vi.mock("@workspace/db", () => ({
  aiUsageLogs: { sellerId: "seller_id", createdAt: "created_at", costMicroUsd: "cost_micro_usd" },
  db: { select: () => ({ from: () => ({ where }) }) },
}))

const { checkDailySpend } = await import("./usage.server")

beforeEach(() => {
  rows = []
  fail = false
  where.mockClear()
})

describe("checkDailySpend", () => {
  it("allows below the cap", async () => {
    rows = [{ total: "400000" }]
    expect(await checkDailySpend("s1", 1_000_000)).toEqual({ spentMicroUsd: 400_000, capMicroUsd: 1_000_000, allowed: true })
  })

  it("blocks at exactly the cap and above it", async () => {
    rows = [{ total: "1000000" }]
    expect((await checkDailySpend("s1", 1_000_000)).allowed).toBe(false)
    rows = [{ total: "1000001" }]
    expect((await checkDailySpend("s1", 1_000_000)).allowed).toBe(false)
  })

  it("reads a bigint sum sent as a string, and no rows as zero", async () => {
    rows = [{ total: "9007199254" }]
    expect((await checkDailySpend("s1", 10_000_000_000)).spentMicroUsd).toBe(9_007_199_254)
    rows = []
    expect((await checkDailySpend("s1", 1)).spentMicroUsd).toBe(0)
  })

  it("throws on a read failure so callers fail closed", async () => {
    fail = true
    await expect(checkDailySpend("s1", 1)).rejects.toThrow("db down")
  })
})
