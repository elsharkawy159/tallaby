import { aiMessages, db } from "@workspace/db"

/**
 * The text log behind Admin › AI › Messages (0225 `ai_messages`, ROADMAP.md
 * F-187): what the seller asked, what the AI answered. Best effort: a missing
 * table or any other error means "not logged", and the seller still gets the
 * answer. Text only: photos and PDFs are counted. Never prints the text.
 */

export const AI_MESSAGE_REQUEST_MAX = 4000
export const AI_MESSAGE_RESPONSE_MAX = 8000

/** Postgres `undefined_table`. */
const UNDEFINED_TABLE = "42P01"

export type AiMessageRow = {
  /** From the session, never from the client. */
  sellerId: string
  /** A store checked as this seller's, or null. */
  storeId?: string | null
  feature: string
  refId?: string | null
  model?: string | null
  status: "ok" | "error"
  errorCode?: string | null
  request: string
  response?: string | null
  /** Photos and files sent with the request. */
  mediaCount?: number
  cached?: boolean
}

const pgErrorCode = (error: unknown): string | undefined => {
  const e = error as { code?: string; cause?: { code?: string } } | null
  return e?.cause?.code ?? e?.code
}

/** Postgres text can't hold a NUL character. */
const clean = (text: string, max: number) => text.replaceAll("\u0000", "").trim().slice(0, max)

/** Never throws. The new row's id (for Like/Dislike), or null when it wasn't logged. */
export async function logAiMessage(row: AiMessageRow): Promise<string | null> {
  try {
    const [saved] = await db
      .insert(aiMessages)
      .values({
        sellerId: row.sellerId,
        storeId: row.storeId ?? null,
        feature: row.feature,
        refId: row.refId ?? null,
        model: row.model ?? null,
        status: row.status,
        errorCode: row.errorCode?.slice(0, 120) ?? null,
        request: clean(row.request, AI_MESSAGE_REQUEST_MAX),
        response: row.response == null ? null : clean(row.response, AI_MESSAGE_RESPONSE_MAX),
        mediaCount: row.mediaCount ?? 0,
        cached: row.cached ?? false,
      })
      .returning({ id: aiMessages.id })
    return saved?.id ?? null
  } catch (error) {
    // The code only: a database error's message carries the query and its text.
    const code = pgErrorCode(error)
    if (code !== UNDEFINED_TABLE) console.error("[ai] message log failed", code ?? (error instanceof Error ? error.name : "unknown"))
    return null
  }
}
