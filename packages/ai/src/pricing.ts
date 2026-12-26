/**
 * USD prices per 1M tokens (standard paid tier), from
 * https://aistudio.google.com/docs/pricing and
 * https://platform.claude.com/docs/en/about-claude/pricing (checked 2026-12-26).
 * Costs are kept in integer micro-USD.
 */

export type ModelPrice = {
  /** Text, image, video and PDF input. */
  input: number
  cachedInput: number
  /** Output, thinking tokens included. */
  output: number
}

export const MODEL_PRICES: Record<string, ModelPrice> = {
  "gemini-3.1-flash-lite": { input: 0.25, cachedInput: 0.025, output: 1.5 },
  // Fallbacks (checked 2026-10-28).
  "gemini-3.5-flash-lite": { input: 0.3, cachedInput: 0.03, output: 2.5 },
  "gemini-3.6-flash": { input: 0.75, cachedInput: 0.075, output: 3.75 },
  // For prompts up to 100,000 tokens (5× above that; docs/ai.md caps every input far below it).
  "claude-haiku-5-5": { input: 0.1, cachedInput: 0.01, output: 0.5 },
  "claude-sonnet-5-6": { input: 2, cachedInput: 0.1, output: 10 },
}

/** Announced price changes: the new price counts from `from`. */
const PRICE_CHANGES: Record<string, { from: string; price: ModelPrice }> = {
  "gemini-3.6-flash": { from: "2027-01-01T00:00:00Z", price: { input: 1.5, cachedInput: 0.15, output: 7.5 } },
}

function priceOf(model: string, now: Date): ModelPrice {
  const change = PRICE_CHANGES[model]
  if (change && now >= new Date(change.from)) return change.price
  return MODEL_PRICES[model] ?? FALLBACK_PRICE
}

/** Unknown models are priced like a mid Flash tier, so costs are never undercounted to zero. */
const FALLBACK_PRICE: ModelPrice = { input: 0.75, cachedInput: 0.075, output: 3.75 }

export type TokenUsage = {
  inputTokens?: number
  /** Part of `inputTokens` that was served from the cache. */
  cachedInputTokens?: number
  outputTokens?: number
}

const count = (value: number | undefined) =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0

/** Cost of one call in micro-USD (1 USD = 1,000,000). Price per 1M tokens × tokens = micro-USD. */
export function costMicroUsd(model: string, usage: TokenUsage, now = new Date()): number {
  const price = priceOf(model, now)
  const input = count(usage.inputTokens)
  const cached = Math.min(count(usage.cachedInputTokens), input)
  const output = count(usage.outputTokens)
  return Math.ceil((input - cached) * price.input + cached * price.cachedInput + output * price.output)
}
