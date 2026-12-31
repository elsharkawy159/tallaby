import { PgDialect } from "drizzle-orm/pg-core"
import type { SQL } from "drizzle-orm"
import { describe, expect, it, vi } from "vitest"

const where = vi.hoisted(() => vi.fn(async (_condition: SQL) => [{ total: "0", value: 3 }]))
vi.mock("@workspace/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@workspace/db")>()
  return { ...actual, db: { select: () => ({ from: () => ({ where }) }) } }
})

const { checkDailyCap, checkDailySpend, countAiUsageSince, PLATFORM_AI_FEATURES } = await import("./usage.server")
const seller = "00000000-0000-4000-8000-000000000001"

describe("checkDailySpend and platform features", () => {
  it("lists the storefront UI words fill as Tallaby's own cost", () => {
    expect(PLATFORM_AI_FEATURES).toEqual(["storefront_ui_translate", "store_chat"])
  })

  it("sums every feature of the seller except the platform ones", async () => {
    await checkDailySpend(seller, 1_000_000)
    const query = new PgDialect().sqlToQuery(where.mock.calls[0]![0])
    expect(query.sql).toContain('"ai_usage_logs"."seller_id" = $1')
    expect(query.sql).toContain('"ai_usage_logs"."feature" not in ($3, $4)')
    expect(query.params).toEqual(expect.arrayContaining(["storefront_ui_translate", "store_chat"]))
  })
})

describe("checkDailyCap", () => {
  const lastQuery = () => new PgDialect().sqlToQuery(where.mock.calls.at(-1)![0]).sql

  // Points come back when a call fails, so without this a request that always fails has no limit.
  it("counts failed calls the provider billed, not only answers", async () => {
    expect(await checkDailyCap(seller, "mate", 5)).toEqual({ used: 3, limit: 5, remaining: 2, allowed: true })
    expect(lastQuery()).toContain('("ai_usage_logs"."status" = $3 or "ai_usage_logs"."cost_micro_usd" > $4)')
  })

  it("leaves the count of answers alone", async () => {
    await countAiUsageSince(seller, "mate", new Date())
    expect(lastQuery()).not.toContain("cost_micro_usd")
  })
})
