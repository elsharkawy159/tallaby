import { inArray } from "drizzle-orm"
import { db, platformSwitches } from "@workspace/db"
import { AI_CLAUDE_SONNET_SWITCH, AI_CLAUDE_SWITCH, choiceFromSwitches, isAiChoice, type AiChoice } from "./choice"
import { modelChainForTier, type ModelTier } from "./models"

/** How far a server process may be behind a change made in Admin. */
const CHOICE_TTL_MS = 30_000

let memo: { choice: Promise<AiChoice>; expiresAt: number } | null = null

/** The stored choice, read fresh. Throws on a database error. */
export async function readAiChoice(): Promise<AiChoice> {
  const rows = await db
    .select({ key: platformSwitches.key, enabled: platformSwitches.enabled })
    .from(platformSwitches)
    .where(inArray(platformSwitches.key, [AI_CLAUDE_SWITCH, AI_CLAUDE_SONNET_SWITCH]))
  return choiceFromSwitches(rows)
}

/**
 * The choice for a model call, up to 30 s behind Admin. Never throws: a failed
 * read answers Gemini, and the next call reads again. `AI_CHOICE` overrides it
 * outside production, to try Claude without switching every seller.
 */
export async function getAiChoice(now = Date.now()): Promise<AiChoice> {
  const override = process.env.NODE_ENV === "production" ? undefined : process.env.AI_CHOICE?.trim()
  if (isAiChoice(override)) return override
  if (!memo || memo.expiresAt <= now) memo = { choice: readAiChoice(), expiresAt: now + CHOICE_TTL_MS }
  const current = memo
  try {
    return await current.choice
  } catch (error) {
    if (memo === current) memo = null
    console.warn("[ai] could not read the AI choice, using Gemini", error instanceof Error ? error.message : error)
    return "gemini"
  }
}

/** Every model to try for a tier, first choice first: under `fixed` when the feature asks for one, else under the current choice. */
export async function resolveModelChain(tier: ModelTier, fixed?: AiChoice): Promise<string[]> {
  return modelChainForTier(tier, process.env, fixed ?? (await getAiChoice()))
}

/**
 * The chain for a multi-step tool loop. Claude means Haiku here, also when
 * Sonnet is chosen: a loop sends its tools again on every step, and its dollar
 * stop per turn is set for a cheap model.
 */
export async function resolveToolModelChain(): Promise<string[]> {
  const choice = await getAiChoice()
  return modelChainForTier("fast", process.env, choice === "claude_sonnet" ? "claude_haiku" : choice)
}

/** Test seam. */
export function clearAiChoice(): void {
  memo = null
}
