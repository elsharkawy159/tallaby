import { createAnthropic } from "@ai-sdk/anthropic"
import { createGoogleGenerativeAI } from "@ai-sdk/google"
import type { LanguageModel } from "ai"
import { isClaudeModel } from "./models"

/** Server-only: the provider keys never leave server code (CLAUDE.md rule 10). */

/**
 * AI is on when the Gemini key is set and `AI_ENABLED` is not "false" (the kill
 * switch). Gemini is needed even when Claude is chosen: it is the backup.
 */
export function aiConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  const enabled = env.AI_ENABLED?.trim().toLowerCase()
  return Boolean(env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) && enabled !== "false" && enabled !== "0"
}

let gemini: ReturnType<typeof createGoogleGenerativeAI> | null = null
let claude: ReturnType<typeof createAnthropic> | null = null

/** The model behind an id, from whichever provider makes it. */
export function languageModel(modelId: string): LanguageModel {
  if (isClaudeModel(modelId)) {
    claude ??= createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY?.trim() || "" })
    // Its types are newer than `ai` 7.0.138's: one more finish reason ("interrupted"), which nothing here reads.
    return claude(modelId) as unknown as LanguageModel
  }
  gemini ??= createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() || "" })
  return gemini(modelId)
}
