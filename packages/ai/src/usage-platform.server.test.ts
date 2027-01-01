import { PgDialect } from "drizzle-orm/pg-core"
import type { SQL } from "drizzle-orm"
import { describe, expect, it, vi } from "vitest"

const where = vi.hoisted(() => vi.fn(async (_condition: SQL) => [{ total: "0" }]))
vi.mock("@workspace/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@workspace/db")>()
  return { ...actual, db: { select: () => ({ from: () => ({ where }) }) } }
})

const { checkDailySpend, PLATFORM_AI_FEATURES } = await import("./usage.server")

describe("checkDailySpend and platform features", () => {
  it("lists the storefront UI words fill as Tallaby's own cost", () => {
    expect(PLATFORM_AI_FEATURES).toEqual(["storefront_ui_translate", "store_chat"])
  })

  it("sums every feature of the seller except the platform ones", async () => {
    await checkDailySpend("00000000-0000-4000-8000-000000000001", 1_000_000)
    const query = new PgDialect().sqlToQuery(where.mock.calls[0]![0])
    expect(query.sql).toContain('"ai_usage_logs"."seller_id" = $1')
    expect(query.sql).toContain('"ai_usage_logs"."feature" not in ($3, $4)')
    expect(query.params).toEqual(expect.arrayContaining(["storefront_ui_translate", "store_chat"]))
  })
})
