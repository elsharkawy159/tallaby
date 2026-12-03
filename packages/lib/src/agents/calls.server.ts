/**
 * MCP tool call bookkeeping (ROADMAP.md F-29c, design note §8–§9; tables from
 * 0133): durable per-grant rate limits in agent_rate_windows, the activity log
 * in agent_tool_calls, and idempotency keys. Server only;
 * never cached (CLAUDE.md rule 8).
 */
import { agentRateWindows, agentToolCalls, and, db, eq, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { AGENT_RATE_LIMITS, isIdempotencyKey, rateRetryAfter, rateWindowStart, summarizeArgs, wellFormedJson, type RateBucket } from "./calls.lib";

/** `limit`, `remaining` and `resetSeconds` describe the first bucket asked for. */
export type RateCheck =
  | { ok: true; limit: number; remaining: number; resetSeconds: number }
  /** `first`: the call that crossed the limit; the ones after it need no log row of their own. */
  | { ok: false; bucket: RateBucket; limit: number; retryAfter: number; first: boolean };

/**
 * Counts one call in each bucket and says whether any went over its limit.
 * One upsert per bucket (`count = count + 1 RETURNING count`), so concurrent
 * serverless instances share the same counters.
 */
export async function hitAgentRateLimits(grantId: string, buckets: readonly RateBucket[], now = new Date()): Promise<RateCheck> {
  let window: { limit: number; remaining: number; resetSeconds: number } | null = null;
  for (const bucket of buckets) {
    const { windowSeconds, limit } = AGENT_RATE_LIMITS[bucket];
    const windowStart = rateWindowStart(now, windowSeconds).toISOString();
    const [row] = await db
      .insert(agentRateWindows)
      .values({ grantId, bucket, windowStart, count: 1 })
      .onConflictDoUpdate({
        target: [agentRateWindows.grantId, agentRateWindows.bucket, agentRateWindows.windowStart],
        set: { count: sql`${agentRateWindows.count} + 1` },
      })
      .returning({ count: agentRateWindows.count });
    const used = row?.count ?? 0;
    if (used > limit) return { ok: false, bucket, limit, retryAfter: rateRetryAfter(now, windowSeconds), first: used === limit + 1 };
    window ??= { limit, remaining: limit - used, resetSeconds: rateRetryAfter(now, windowSeconds) };
  }
  return { ok: true, ...(window ?? { limit: 0, remaining: 0, resetSeconds: 0 }) };
}

const durationOf = (ms: number | null | undefined) => (ms == null ? null : Math.max(0, Math.round(ms)));

export type ToolCallStatus = "ok" | "error" | "denied" | "rate_limited";

/** "api" (0198): a REST call made with an API key. */
export type ToolCallSource = "mcp" | "in_app" | "builder" | "api";

export type ToolCallRecord = {
  /** Required for MCP and API rows (0158, 0198 checks); null for in-app and builder runs. */
  grantId: string | null;
  /** Who ran the tool; defaults to "mcp" (0158). */
  source?: ToolCallSource;
  sellerId: string;
  storeId?: string | null;
  tool: string;
  args?: Record<string, unknown> | null;
  status: ToolCallStatus;
  errorCode?: string | null;
  idempotencyKey?: string | null;
  resultRef?: Record<string, unknown> | null;
  durationMs?: number | null;
};

type ToolCallRow = typeof agentToolCalls.$inferInsert;

/** Before 0198 the source check refuses 'api'. */
function apiSourceRefused(error: unknown): boolean {
  const e = (error as { cause?: unknown })?.cause ?? error;
  const { code, constraint_name: constraint } = (e ?? {}) as { code?: string; constraint_name?: string };
  return code === "23514" && constraint === "agent_tool_calls_source_check";
}

/** Inserts unless the idempotency key is taken (null then). An API row falls back to 'mcp' until 0198 is applied. */
async function insertToolCall(row: ToolCallRow): Promise<string | null> {
  const insert = async (values: ToolCallRow) => {
    const rows = await db.insert(agentToolCalls).values(values).onConflictDoNothing().returning({ id: agentToolCalls.id });
    return rows[0]?.id ?? null;
  };
  try {
    return await insert(row);
  } catch (error) {
    if (row.source !== "api" || !apiSourceRefused(error)) throw error;
    return insert({ ...row, source: "mcp" });
  }
}

/**
 * Writes one activity row. A failure here is logged and never fails the tool
 * call. With an idempotency key, returns false when the key was already used
 * (the caller then returns the stored result instead).
 */
export async function recordAgentToolCall(call: ToolCallRecord): Promise<boolean> {
  const source = call.source ?? "mcp";
  // Idempotency keys are per grant; a row without a grant never claims one.
  const key = call.grantId && isIdempotencyKey(call.idempotencyKey) ? call.idempotencyKey : null;
  if ((source === "mcp" || source === "api") && !call.grantId) {
    logServerError("integration", "mcp tool call without a grant", { tool: call.tool }, new Error("missing grant"));
    return true;
  }
  try {
    const id = await insertToolCall({
      grantId: call.grantId,
      source,
      sellerId: call.sellerId,
      storeId: call.storeId ?? null,
      tool: call.tool.slice(0, 100),
      argsSummary: summarizeArgs(call.args),
      status: call.status,
      errorCode: call.errorCode?.slice(0, 100) ?? null,
      idempotencyKey: key,
      resultRef: wellFormedJson(call.resultRef ?? null),
      durationMs: durationOf(call.durationMs),
    });
    return id !== null;
  } catch (error) {
    logServerError("integration", "agent tool call log failed", { tool: call.tool, source, grantId: call.grantId }, error);
    return true;
  }
}

// ── Idempotency (F-17a; MCP since 2026-12) ──────────────────────────────────

const IDEMPOTENCY_HOURS = 24;
const IN_PROGRESS = "in_progress";

export type IdempotentStart =
  /** Run the request, then call `finishIdempotentCall` with this id. */
  | { kind: "run"; callId: string }
  /** The same request already succeeded: answer with what it stored. */
  | { kind: "replay"; resultRef: Record<string, unknown> }
  /** The same key is running now, or its request never finished (its outcome is unknown). */
  | { kind: "in_progress" }
  /** The key was used for another request. */
  | { kind: "mismatch" };

/**
 * Claims an idempotency key before the request runs (REST's `Idempotency-Key`
 * header, MCP's `idempotencyKey` input), so two requests with the same key at
 * the same moment can't both run. The claim is the activity row itself, marked `in_progress`;
 * `requestHash` ties the key to one exact request. Keys work for 24 hours.
 */
export async function beginIdempotentCall(input: {
  grantId: string;
  sellerId: string;
  storeId: string | null;
  source: "api" | "mcp";
  tool: string;
  args?: Record<string, unknown> | null;
  idempotencyKey: string;
  requestHash: string;
  now?: Date;
}): Promise<IdempotentStart> {
  const now = input.now ?? new Date();
  const claim = () =>
    insertToolCall({
      grantId: input.grantId,
      source: input.source,
      sellerId: input.sellerId,
      storeId: input.storeId,
      tool: input.tool.slice(0, 100),
      argsSummary: summarizeArgs(input.args),
      status: "error",
      errorCode: IN_PROGRESS,
      idempotencyKey: input.idempotencyKey,
      resultRef: { request: input.requestHash },
    });

  const claimed = await claim();
  if (claimed) return { kind: "run", callId: claimed };

  const sameKey = and(eq(agentToolCalls.grantId, input.grantId), eq(agentToolCalls.idempotencyKey, input.idempotencyKey));
  const since = new Date(now.getTime() - IDEMPOTENCY_HOURS * 60 * 60 * 1000).toISOString();
  const [row] = await db
    .select({
      tool: agentToolCalls.tool,
      status: agentToolCalls.status,
      resultRef: agentToolCalls.resultRef,
      expired: sql<boolean>`${agentToolCalls.createdAt} <= ${since}::timestamptz`,
    })
    .from(agentToolCalls)
    .where(sameKey)
    .limit(1);
  if (!row || row.expired) {
    // The other request failed meanwhile and let go of the key, or the key is a day old: take it.
    if (row) {
      await db.update(agentToolCalls).set({ idempotencyKey: null }).where(and(sameKey, sql`${agentToolCalls.createdAt} <= ${since}::timestamptz`));
    }
    const second = await claim();
    return second ? { kind: "run", callId: second } : { kind: "in_progress" };
  }
  if (row.tool !== input.tool.slice(0, 100) || row.resultRef?.request !== input.requestHash) return { kind: "mismatch" };
  if (row.status !== "ok") return { kind: "in_progress" };
  return { kind: "replay", resultRef: (row.resultRef.result ?? {}) as Record<string, unknown> };
}

/**
 * Closes a claimed request. Success keeps the key and `resultRef` for replays; a
 * failure lets go of the key, so it can be tried again, unless `keepKey`: the
 * outcome is unknown, and the same key then answers `in_progress`. Never throws.
 */
export async function finishIdempotentCall(
  callId: string,
  outcome:
    | { status: "ok"; requestHash: string; resultRef: Record<string, unknown>; durationMs?: number }
    | { status: "error"; errorCode: string; keepKey?: boolean; durationMs?: number },
): Promise<void> {
  try {
    await db
      .update(agentToolCalls)
      .set(
        outcome.status === "ok"
          ? { status: "ok", errorCode: null, resultRef: { request: outcome.requestHash, result: wellFormedJson(outcome.resultRef) }, durationMs: durationOf(outcome.durationMs) }
          : {
              status: "error",
              errorCode: outcome.errorCode.slice(0, 100),
              durationMs: durationOf(outcome.durationMs),
              ...(outcome.keepKey ? {} : { idempotencyKey: null, resultRef: null }),
            },
      )
      .where(eq(agentToolCalls.id, callId));
  } catch (error) {
    logServerError("integration", "idempotent call not closed", { callId }, error);
  }
}

const PURGE_BATCH = 5_000;

/**
 * Deletes in batches until a batch comes back short. `remove` picks its rows
 * FOR UPDATE SKIP LOCKED, so two servers cleaning at once share the work.
 */
export async function purgeInBatches(remove: (limit: number) => Promise<Iterable<unknown>>, batch = PURGE_BATCH): Promise<number> {
  let deleted = 0;
  for (;;) {
    const rows = [...(await remove(batch))].length;
    deleted += rows;
    if (rows < batch) return deleted;
  }
}

/** Housekeeping (design note §8, owner: 90 days): old activity rows and spent rate windows. */
export async function purgeOldAgentActivity(now = new Date(), batch = PURGE_BATCH): Promise<{ calls: number; windows: number }> {
  const callCutoff = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString();
  const windowCutoff = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const calls = await purgeInBatches(
    (limit) =>
      db.execute(sql`
        DELETE FROM agent_tool_calls WHERE id IN (
          SELECT id FROM agent_tool_calls WHERE created_at < ${callCutoff}::timestamptz ORDER BY created_at LIMIT ${limit} FOR UPDATE SKIP LOCKED
        ) RETURNING 1`) as unknown as Promise<Iterable<unknown>>,
    batch,
  );
  const windows = await purgeInBatches(
    (limit) =>
      db.execute(sql`
        DELETE FROM agent_rate_windows WHERE (grant_id, bucket, window_start) IN (
          SELECT grant_id, bucket, window_start FROM agent_rate_windows WHERE window_start < ${windowCutoff}::timestamptz LIMIT ${limit} FOR UPDATE SKIP LOCKED
        ) RETURNING 1`) as unknown as Promise<Iterable<unknown>>,
    batch,
  );
  return { calls, windows };
}
