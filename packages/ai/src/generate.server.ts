import { APICallError, generateText, NoObjectGeneratedError, Output, RetryError, streamText, type LanguageModel } from "ai"
import { cacheRedisConfigured } from "@workspace/redis"
import { z } from "zod"
import { modelCallSettings, type MediaResolution, type ThinkingLevel } from "./call-settings"
import type { AiChoice } from "./choice"
import { resolveModelChain } from "./choice.server"
import { haikuSchema, isSchemaTooBig } from "./haiku-schema"
import { logAiMessage } from "./messages.server"
import { CLAUDE_HAIKU, type ModelTier } from "./models"
import { costMicroUsd } from "./pricing"
import { languageModel } from "./providers.server"
import { readSharedResult, resultCacheKey, writeSharedResult, type SharedResultRef } from "./result-cache.server"
import { logAiUsage, type AiOwner } from "./usage.server"

/**
 * One structured (zod) model call with usage logging (PLAN.md AI-0). Every
 * call writes an ai_usage_logs row, success or failure. A failed call moves
 * on to the next model of the tier's chain (cheap fallbacks, then the smart
 * tier), within one time budget that fits the route's 60 s limit. An
 * overloaded first model gets one more try after a short wait before the
 * chain moves on. Cost rules for every AI feature: docs/ai.md.
 */

export type GenerateContentPart =
  | { type: "text"; text: string }
  | { type: "image"; data: Uint8Array; mediaType: string }
  | { type: "file"; data: Uint8Array; mediaType: string }

export type GenerateStructuredOptions<TSchema extends z.ZodType> = AiOwner & {
  /** Usage-log key, e.g. "product_autofill". */
  feature: string
  /**
   * Written to ai_usage_logs.ref_id, e.g. the store build id, so spend can be
   * summed per build. Not part of the result-cache key.
   */
  refId?: string | null
  /**
   * The text log for Admin › AI › Messages (0225). By default the call is
   * logged with its text parts as the request. `request`: the seller's own
   * words instead; `storeId`: the checked store it was for. `false`: a caller
   * that logs the whole turn itself (the editor chats, Mate).
   */
  messageLog?: { request?: string; storeId?: string | null } | false
  tier: ModelTier
  /** Keeps this feature on one AI whatever Admin › AI usage says: for a feature priced and tested on it only. */
  choice?: AiChoice
  schema: TSchema
  system: string
  content: GenerateContentPart[]
  /** Test seam: replaces the real model. */
  model?: (modelId: string) => LanguageModel
  maxOutputTokens?: number
  /** Total time for every attempt together, in ms. */
  budgetMs?: number
  /**
   * Tokens billed per image or PDF page (docs/ai.md). "low" for photos the
   * model only needs to recognise; "medium" (default) when it must read small
   * text, such as a review screenshot or a spec sheet.
   */
  mediaResolution?: MediaResolution
  /** Thinking tokens bill as output. Default "low"; "minimal" for plain copy work. */
  thinkingLevel?: ThinkingLevel
  /**
   * Keep the answer this long (ms) and return it, free, when the same seller
   * sends the same input to the same feature again. 0 (default) = no cache.
   */
  cacheMs?: number
  /** Test seam: the wait before retrying an overloaded first model. */
  busyRetryDelayMs?: number
  /**
   * Stops the call: nothing more is tried (no next model, no busy retry), the
   * attempt is logged as an error with errorCode "AbortError", and an
   * AbortError is thrown.
   */
  abortSignal?: AbortSignal
}

export type StreamStructuredOptions<TSchema extends z.ZodType> = GenerateStructuredOptions<TSchema> & {
  /** Called with each partial object (deep partial); not on a cache hit. */
  onPartial?: (partial: unknown) => void
}

/** Fits inside a 60 s route with time left to answer. */
const DEFAULT_BUDGET_MS = 50_000
const MAX_CALL_MS = 40_000
/** Not worth starting another model with less time than this. */
const MIN_CALL_MS = 8_000
/**
 * An overloaded cheap model often answers a second later; one short wait is
 * cheaper than the next model in the chain (gemini-3.6-flash costs ~3×).
 */
const BUSY_RETRY_DELAY_MS = 2_000

// AI SDK v7 takes images as file parts with an image/* media type.
const toSdkPart = (part: GenerateContentPart) =>
  part.type === "text" ? part : { type: "file" as const, data: part.data, mediaType: part.mediaType }

type CallUsage = { inputTokens?: number; cachedInputTokens?: number; outputTokens?: number }

/** The provider error behind an SDK retry wrapper. */
const rootError = (error: unknown): unknown => (RetryError.isInstance(error) ? error.lastError : error)

const errorCode = (error: unknown) => {
  const root = rootError(error)
  const name = root instanceof Error ? root.name : "unknown"
  const status = APICallError.isInstance(root) && root.statusCode ? `_${root.statusCode}` : ""
  // "length": the answer was cut off at `maxOutputTokens`, so the limit is too low for this input.
  const cutOff = NoObjectGeneratedError.isInstance(root) && root.finishReason === "length" ? "_length" : ""
  return `${name.replace(/^AI_/, "")}${status}${cutOff}`.slice(0, 60) || "unknown"
}

export type AiErrorKind = "busy" | "timeout" | "failed"

/** What went wrong, for the message a seller sees: provider overloaded, too slow, or anything else. */
export function aiErrorKind(error: unknown): AiErrorKind {
  const root = rootError(error)
  const name = root instanceof Error ? root.name : ""
  const message = root instanceof Error ? root.message : String(root ?? "")
  if (name === "TimeoutError" || name === "AbortError" || /timed? ?out|deadline/i.test(message)) return "timeout"
  if (APICallError.isInstance(root) && [429, 500, 503, 504, 529].includes(root.statusCode ?? 0)) return "busy"
  if (/high demand|overloaded|unavailable|resource.?exhausted|try again later/i.test(message)) return "busy"
  return "failed"
}

const abortError = (signal: AbortSignal) =>
  signal.reason instanceof Error && signal.reason.name === "AbortError"
    ? signal.reason
    : new DOMException("The operation was aborted.", "AbortError")

/** Schemas Claude Haiku refused as too big for its strict JSON mode, so only the first call in this process asks twice. */
const looseHaikuSchemas = new WeakSet<z.ZodType>()

/** One attempt on one model. With `stream` it streams partials (same call, same logging). */
async function callOnce<TSchema extends z.ZodType>(
  modelId: string,
  options: StreamStructuredOptions<TSchema>,
  timeoutMs: number,
  stream: boolean,
): Promise<{ object: z.infer<TSchema>; usage: CallUsage }> {
  const model = options.model ? options.model(modelId) : languageModel(modelId)
  const started = Date.now()
  const signal = options.abortSignal
  // For a stopped stream: whether a request went out, and how much of the answer arrived.
  let requestSent = false
  // The latest partial object; measured once, only when the stream is stopped (not on every partial).
  let lastPartial: unknown
  const haiku = modelId === CLAUDE_HAIKU
  const looseJson = haiku && looseHaikuSchemas.has(options.schema)
  try {
    if (signal?.aborted) throw abortError(signal)
    const settings = {
      model,
      instructions: options.system,
      messages: [{ role: "user" as const, content: options.content.map(toSdkPart) }],
      output: Output.object({ schema: haiku ? haikuSchema(options.schema, looseJson ? "loose" : "strict") : options.schema }),
      // An overloaded model rarely recovers in seconds; the next model is the retry.
      maxRetries: 0,
      timeout: timeoutMs,
      abortSignal: signal,
      // Listing copy needs little reasoning; thinking tokens bill as output.
      ...modelCallSettings(modelId, {
        thinkingLevel: options.thinkingLevel,
        mediaResolution: options.mediaResolution ?? "medium",
        maxOutputTokens: options.maxOutputTokens ?? 4096,
        temperature: 0.4,
        looseJson,
      }),
    }
    let output: unknown
    let rawUsage: unknown
    if (stream) {
      // streamText's default onError prints the whole provider error, whose
      // request body holds the prompt (seller text, drafts). Keep it instead,
      // print nothing, and rethrow it so the busy retry and errorCode see the
      // provider error, not the generic NoOutputGeneratedError.
      let streamError: unknown
      requestSent = true
      const streamed = streamText({
        ...settings,
        onError: ({ error }: { error: unknown }) => {
          streamError ??= error
        },
      })
      try {
        for await (const partial of streamed.partialOutputStream) {
          if (signal?.aborted) break
          lastPartial = partial
          options.onPartial?.(partial)
        }
        if (signal?.aborted) throw abortError(signal)
        output = await streamed.output
        rawUsage = await streamed.usage
      } catch (error) {
        if (signal?.aborted) throw abortError(signal)
        throw streamError ?? error
      }
    } else {
      const result = await generateText(settings)
      output = result.output
      rawUsage = result.usage
    }
    if (signal?.aborted) throw abortError(signal)
    const usage = readUsage(rawUsage)
    await logAiUsage({
      ...ownerOf(options),
      feature: options.feature,
      refId: options.refId ?? null,
      model: modelId,
      status: "ok",
      ...usage,
      costMicroUsd: costMicroUsd(modelId, usage),
      latencyMs: Date.now() - started,
    })
    return { object: output as z.infer<TSchema>, usage }
  } catch (error) {
    if (haiku && !looseJson && !signal?.aborted && isSchemaTooBig(rootError(error))) {
      looseHaikuSchemas.add(options.schema)
      return callOnce(modelId, options, timeoutMs, stream)
    }
    // A stopped stream, and an answer that isn't the object asked for, were still
    // billed by the provider: log them so the spend caps and margins count them.
    // The usage of a stopped stream is an estimate. Nothing was sent when it was stopped first.
    const stopped = Boolean(signal?.aborted && stream && requestSent)
    const root = rootError(error)
    const billed = stopped
      ? estimateStoppedUsage(options, partialLength(lastPartial))
      : NoObjectGeneratedError.isInstance(root) && root.usage
        ? readUsage(root.usage)
        : undefined
    await logAiUsage({
      ...ownerOf(options),
      feature: options.feature,
      refId: options.refId ?? null,
      model: modelId,
      status: "error",
      ...billed,
      ...(billed && { costMicroUsd: costMicroUsd(modelId, billed) }),
      latencyMs: Date.now() - started,
      errorCode: signal?.aborted ? "AbortError" : errorCode(error),
    })
    throw signal?.aborted ? abortError(signal) : error
  }
}

/** Tokens billed per image or PDF page in an estimate (about 258 at the low setting, docs/ai.md). */
const ESTIMATED_MEDIA_TOKENS = 258

/** About 4 characters a token, for a stopped stream whose provider usage never arrived. */
/** The JSON length of the partial answer that arrived (0 when none, or when it can't be measured). */
function partialLength(partial: unknown): number {
  try {
    return JSON.stringify(partial ?? "").length
  } catch {
    return 0
  }
}

function estimateStoppedUsage(options: GenerateStructuredOptions<z.ZodType>, partialChars: number): CallUsage {
  const textChars = options.content.reduce((sum, part) => sum + (part.type === "text" ? part.text.length : 0), 0)
  const mediaParts = options.content.filter((part) => part.type !== "text").length
  return {
    inputTokens: Math.ceil((options.system.length + textChars) / 4) + mediaParts * ESTIMATED_MEDIA_TOKENS,
    outputTokens: Math.ceil(partialChars / 4),
  }
}

function readUsage(usage: unknown): CallUsage {
  const u = (usage ?? {}) as Record<string, unknown>
  const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined)
  const details = (u.inputTokenDetails ?? {}) as Record<string, unknown>
  return {
    inputTokens: num(u.inputTokens),
    cachedInputTokens: num(details.cacheReadTokens) ?? num(u.cachedInputTokens),
    outputTokens: num(u.outputTokens),
  }
}

const ownerOf = ({ sellerId, ownerRef }: AiOwner): AiOwner => (ownerRef === undefined ? { sellerId } : { ownerRef })
const ownerId = (owner: AiOwner): string => owner.ownerRef ?? owner.sellerId

/** Everything that decides the answer, so a cache hit is only ever the same request. */
const cacheKeyFor = (options: GenerateStructuredOptions<z.ZodType>, firstModel: string) =>
  resultCacheKey([
    // Switching the AI in Admin must not keep serving the other one's answers.
    firstModel,
    options.feature,
    ownerId(options),
    options.tier,
    options.mediaResolution ?? "medium",
    options.system,
    ...options.content.flatMap((part) => (part.type === "text" ? [part.type, part.text] : [part.type, part.mediaType, part.data])),
  ])

/** The schema as text, only needed for Redis: null when Redis is off or the schema can't be described. */
function schemaShape(schema: z.ZodType): string | null {
  if (!cacheRedisConfigured()) return null
  try {
    return JSON.stringify(z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }))
  } catch {
    return null
  }
}

const cacheRefFor = (options: GenerateStructuredOptions<z.ZodType>, firstModel: string): SharedResultRef => ({
  key: cacheKeyFor(options, firstModel),
  sellerId: ownerId(options),
  feature: options.feature,
  shape: schemaShape(options.schema),
})

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

type StructuredResult<TSchema extends z.ZodType> = {
  object: z.infer<TSchema>
  usage: CallUsage
  modelId: string
  cached?: boolean
  /** The logged message (0225), for the seller's Like or Dislike. Absent when it wasn't logged. */
  messageId?: string
}

export function generateStructured<TSchema extends z.ZodType>(
  options: GenerateStructuredOptions<TSchema>,
): Promise<StructuredResult<TSchema>> {
  return run(options, false)
}

/**
 * The same call as generateStructured (chain, busy retry, budget, cache, one
 * usage row per attempt), but the model streams: each partial object goes to
 * `onPartial` as it grows. A cache hit answers at once and never calls it.
 */
export function streamStructured<TSchema extends z.ZodType>(
  options: StreamStructuredOptions<TSchema>,
): Promise<StructuredResult<TSchema>> {
  return run(options, true)
}

/** One text-log row for the whole call, however many models were tried. */
function logMessage(
  options: GenerateStructuredOptions<z.ZodType>,
  outcome: { result: { object: unknown; modelId: string; cached?: boolean } } | { error: unknown },
): Promise<string | null> {
  const log = options.messageLog
  // The text log is the sellers' (Admin › AI › Messages).
  if (log === false || options.sellerId === undefined) return Promise.resolve(null)
  const answer = "result" in outcome ? outcome.result : null
  return logAiMessage({
    sellerId: options.sellerId,
    storeId: log?.storeId ?? null,
    feature: options.feature,
    refId: options.refId ?? null,
    model: answer?.modelId ?? null,
    status: answer ? "ok" : "error",
    errorCode: "error" in outcome ? errorCode(outcome.error) : null,
    request: log?.request ?? options.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n\n"),
    response: answer ? JSON.stringify(answer.object) : null,
    mediaCount: options.content.filter((part) => part.type !== "text").length,
    cached: Boolean(answer?.cached),
  })
}

async function run<TSchema extends z.ZodType>(
  options: StreamStructuredOptions<TSchema>,
  stream: boolean,
): Promise<StructuredResult<TSchema>> {
  let result: StructuredResult<TSchema>
  try {
    result = await runChain(options, stream)
  } catch (error) {
    // Stopped by the seller: there is no answer to read.
    if (!options.abortSignal?.aborted) await logMessage(options, { error })
    throw error
  }
  const messageId = await logMessage(options, { result })
  return messageId ? { ...result, messageId } : result
}

async function runChain<TSchema extends z.ZodType>(
  options: StreamStructuredOptions<TSchema>,
  stream: boolean,
): Promise<StructuredResult<TSchema>> {
  const chain = await resolveModelChain(options.tier, options.choice)
  const cacheRef = options.cacheMs ? cacheRefFor(options, chain[0]!) : null
  if (cacheRef) {
    const hit = await readSharedResult<{ object: z.infer<TSchema>; modelId: string }>(cacheRef)
    if (hit) return { ...hit, usage: {}, cached: true }
  }

  const deadline = Date.now() + (options.budgetMs ?? DEFAULT_BUDGET_MS)
  const retryDelay = options.busyRetryDelayMs ?? BUSY_RETRY_DELAY_MS
  // The cheapest model, overloaded: wait once and ask it again before paying for the next one.
  const attempts: Array<{ modelId: string; afterBusyMs?: number }> = chain.map((modelId) => ({ modelId }))
  if (chain.length > 1) attempts.splice(1, 0, { modelId: chain[0]!, afterBusyMs: retryDelay })

  let lastError: unknown
  for (const [index, { modelId, afterBusyMs }] of attempts.entries()) {
    if (afterBusyMs !== undefined) {
      if (aiErrorKind(lastError) !== "busy" || deadline - Date.now() - afterBusyMs < MIN_CALL_MS) continue
      await sleep(afterBusyMs)
    }
    const left = deadline - Date.now()
    if (index > 0 && left < MIN_CALL_MS) break
    try {
      const result = { ...(await callOnce(modelId, options, Math.min(MAX_CALL_MS, left), stream)), modelId }
      if (cacheRef) await writeSharedResult(cacheRef, { object: result.object, modelId }, options.cacheMs ?? 0)
      return result
    } catch (error) {
      // Stopped on purpose: no next model, no busy retry.
      if (options.abortSignal?.aborted) throw error
      lastError = error
      console.warn(`[ai] ${options.feature} on ${modelId} failed (${errorCode(error)})`)
    }
  }
  throw lastError
}
