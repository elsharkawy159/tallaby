import { CLAUDE_HAIKU, isClaudeModel } from "./models"

export type ThinkingLevel = "minimal" | "low" | "medium" | "high"
export type MediaResolution = "low" | "medium" | "high"

const MEDIA_RESOLUTION = {
  low: "MEDIA_RESOLUTION_LOW",
  medium: "MEDIA_RESOLUTION_MEDIUM",
  high: "MEDIA_RESOLUTION_HIGH",
} as const

/** Room for the thinking a Claude model can't turn off, which counts toward the output limit. */
const CLAUDE_THINKING_ROOM = 1_500

export type ModelCallOptions = {
  /** Default "low". */
  thinkingLevel?: ThinkingLevel
  /** Gemini only: Claude bills a photo by its size. */
  mediaResolution?: MediaResolution
  temperature: number
  maxOutputTokens: number
  /** Claude Haiku only: the schema is too big for the strict JSON mode (haiku-schema.ts). */
  looseJson?: boolean
}

function geminiSettings(modelId: string, options: ModelCallOptions) {
  const level = options.thinkingLevel ?? "low"
  return {
    temperature: options.temperature,
    maxOutputTokens: options.maxOutputTokens,
    providerOptions: {
      google: {
        // Gemini 2.x takes a thinking budget; 3.x a thinking level.
        thinkingConfig: /^gemini-2\./.test(modelId) ? { thinkingBudget: 0 } : { thinkingLevel: level },
        ...(options.mediaResolution && { mediaResolution: MEDIA_RESOLUTION[options.mediaResolution] }),
      },
    },
  }
}

/** Set by hand: left alone, the SDK takes the loose mode for some schemas that work in the strict one. */
const jsonMode = (options: ModelCallOptions) => ({ structuredOutputMode: options.looseJson ? ("jsonTool" as const) : ("outputFormat" as const) })

/** Claude 5.5 and later refuse `temperature`; only Haiku can turn thinking off. */
function claudeSettings(modelId: string, options: ModelCallOptions) {
  const level = options.thinkingLevel ?? "low"
  if (level === "minimal" && modelId === CLAUDE_HAIKU) {
    return {
      maxOutputTokens: options.maxOutputTokens,
      providerOptions: { anthropic: { ...jsonMode(options), thinking: { type: "disabled" as const } } },
    }
  }
  return {
    maxOutputTokens: options.maxOutputTokens + CLAUDE_THINKING_ROOM,
    providerOptions: {
      anthropic: { ...jsonMode(options), thinking: { type: "adaptive" as const }, effort: level === "minimal" ? ("low" as const) : level },
    },
  }
}

/** The provider-specific part of a model call (`generateText` / `streamText` settings). */
export function modelCallSettings(modelId: string, options: ModelCallOptions) {
  return isClaudeModel(modelId) ? claudeSettings(modelId, options) : geminiSettings(modelId, options)
}
