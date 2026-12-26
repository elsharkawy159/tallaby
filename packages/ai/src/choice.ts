/**
 * Which AI answers sellers (Admin › AI usage). Pure: safe to import anywhere,
 * client components included (`@workspace/ai/choice`).
 */

export const AI_CHOICES = ["gemini", "claude_haiku", "claude_sonnet"] as const

export type AiChoice = (typeof AI_CHOICES)[number]

/**
 * The choice is stored as two rows of `platform_switches`, so it needs no
 * migration: both off (or missing) is Gemini.
 */
export const AI_CLAUDE_SWITCH = "ai_claude"
export const AI_CLAUDE_SONNET_SWITCH = "ai_claude_sonnet"

export function isAiChoice(value: unknown): value is AiChoice {
  return typeof value === "string" && (AI_CHOICES as readonly string[]).includes(value)
}

export function choiceFromSwitches(rows: ReadonlyArray<{ key: string; enabled: unknown }>): AiChoice {
  const on = (key: string) => rows.some((row) => row.key === key && row.enabled === true)
  if (!on(AI_CLAUDE_SWITCH)) return "gemini"
  return on(AI_CLAUDE_SONNET_SWITCH) ? "claude_sonnet" : "claude_haiku"
}

export function switchesForChoice(choice: AiChoice): Array<{ key: string; enabled: boolean }> {
  return [
    { key: AI_CLAUDE_SWITCH, enabled: choice !== "gemini" },
    { key: AI_CLAUDE_SONNET_SWITCH, enabled: choice === "claude_sonnet" },
  ]
}
