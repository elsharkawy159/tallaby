import { and, count, eq, gt, gte, notInArray, or, sql, type SQL } from "drizzle-orm"
import { aiUsageLogs, db } from "@workspace/db"
import { cairoDayStart } from "./day"

export type AiUsageStatus = "ok" | "error" | "blocked"

/** Who a call is for: a seller, or another product's own account (`ownerRef`, 0259), never both. From the session or request host. */
export type AiOwner = { sellerId: string; ownerRef?: undefined } | { ownerRef: string; sellerId?: undefined }

export type AiUsageRow = AiOwner & {
  feature: string
  model: string
  status: AiUsageStatus
  inputTokens?: number
  cachedInputTokens?: number
  outputTokens?: number
  costMicroUsd?: number
  latencyMs?: number
  errorCode?: string
  /** What the call was for, e.g. a store build id (ai_usage_logs.ref_id, 0157). */
  refId?: string | null
}

/** Never throws: a failed log must not fail the seller's request. */
export async function logAiUsage(row: AiUsageRow): Promise<void> {
  try {
    await db.insert(aiUsageLogs).values({
      sellerId: row.sellerId ?? null,
      ownerRef: row.ownerRef ?? null,
      feature: row.feature,
      model: row.model,
      status: row.status,
      inputTokens: row.inputTokens ?? null,
      cachedInputTokens: row.cachedInputTokens ?? null,
      outputTokens: row.outputTokens ?? null,
      costMicroUsd: row.costMicroUsd ?? 0,
      latencyMs: row.latencyMs ?? null,
      errorCode: row.errorCode?.slice(0, 120) ?? null,
      refId: row.refId ?? null,
    })
  } catch (error) {
    console.error("[ai] usage log failed", error instanceof Error ? error.message : error)
  }
}

async function countCalls(sellerId: string, feature: string, since: Date, which: SQL | undefined): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(aiUsageLogs)
    .where(and(eq(aiUsageLogs.sellerId, sellerId), eq(aiUsageLogs.feature, feature), which, gte(aiUsageLogs.createdAt, since.toISOString())))
  return row?.value ?? 0
}

/** Successful calls of one feature by one seller since `since`. */
export async function countAiUsageSince(sellerId: string, feature: string, since: Date): Promise<number> {
  return countCalls(sellerId, feature, since, eq(aiUsageLogs.status, "ok"))
}

export type DailyCap = { used: number; limit: number; remaining: number; allowed: boolean }

/**
 * Answers, and failed calls the provider billed: points come back when a call
 * fails, so a request that always fails would otherwise have no limit at all.
 */
export async function checkDailyCap(sellerId: string, feature: string, limit: number, now = new Date()): Promise<DailyCap> {
  const paidFor = or(eq(aiUsageLogs.status, "ok"), gt(aiUsageLogs.costMicroUsd, 0))
  const used = await countCalls(sellerId, feature, cairoDayStart(now), paidFor)
  const remaining = Math.max(0, limit - used)
  return { used, limit, remaining, allowed: remaining > 0 }
}

export type DailySpend = { spentMicroUsd: number; capMicroUsd: number; allowed: boolean }

/**
 * AI work Tallaby pays for, not the seller: logged in ai_usage_logs under the
 * seller who started it (the table needs one), never counted toward that
 * seller's daily dollar cap and never charged AI points.
 * - `storefront_ui_translate`: the shared storefront UI words of a new store
 *   language, translated once for every store (ROADMAP.md F-144a).
 * - `store_chat`: Tallaby Chat's answers to shoppers (F-206). They have their own
 *   monthly replies and a cap per store, so they never stop the seller's own AI.
 */
export const PLATFORM_AI_FEATURES = ["storefront_ui_translate", "store_chat"] as const

/** Model cost of one seller since the Cairo day start: every feature and status except PLATFORM_AI_FEATURES. Throws on a read failure (callers fail closed). */
export async function checkDailySpend(sellerId: string, capMicroUsd: number, now = new Date()): Promise<DailySpend> {
  const [row] = await db
    .select({ total: sql<string>`coalesce(sum(${aiUsageLogs.costMicroUsd}), 0)::text` })
    .from(aiUsageLogs)
    .where(
      and(
        eq(aiUsageLogs.sellerId, sellerId),
        gte(aiUsageLogs.createdAt, cairoDayStart(now).toISOString()),
        notInArray(aiUsageLogs.feature, [...PLATFORM_AI_FEATURES]),
      ),
    )
  const spentMicroUsd = Number(row?.total ?? 0)
  if (!Number.isFinite(spentMicroUsd)) throw new Error("ai spend sum is not a number")
  return { spentMicroUsd, capMicroUsd, allowed: spentMicroUsd < capMicroUsd }
}
