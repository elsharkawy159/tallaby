import { and, db, eq, mateQuestions } from "@workspace/db";
import type { MateIntent, MateLocale } from "./mate.dto";

/**
 * Tallaby Mate's question log (0204 `mate_questions`, docs/plans/tallaby-mate.md
 * §5.4). Best effort: a missing table (0204 not applied yet) or any other
 * error means "not logged", and Mate still answers. Never logs the question
 * text to the console (CLAUDE.md rule 10).
 */

const QUESTION_MAX = 500;
const ANSWER_MAX = 2000;
const PAGE_PATH_MAX = 300;

/** Postgres `undefined_table`. */
const UNDEFINED_TABLE = "42P01";

const pgErrorCode = (error: unknown): string | undefined => {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.cause?.code ?? e?.code;
};

function reportLogError(action: string, error: unknown) {
  // A missing table is expected until 0204 is applied: stay quiet.
  if (pgErrorCode(error) === UNDEFINED_TABLE) return;
  console.error(`[mate] ${action} failed`, pgErrorCode(error) ?? (error instanceof Error ? error.name : "unknown"));
}

export type MateLogEntry = {
  sellerId: string;
  /** Verified store id, or null. */
  storeId: string | null;
  userId: string | null;
  locale: MateLocale;
  pagePath: string | null;
  intent: MateIntent;
  question: string;
  answer: string | null;
  docPaths: readonly string[];
  charged: boolean;
  cached: boolean;
};

/** The new row's id, or null when it wasn't logged. */
export async function logMateQuestion(entry: MateLogEntry): Promise<string | null> {
  try {
    const [row] = await db
      .insert(mateQuestions)
      .values({
        sellerId: entry.sellerId,
        storeId: entry.storeId,
        userId: entry.userId,
        locale: entry.locale,
        pagePath: entry.pagePath ? entry.pagePath.slice(0, PAGE_PATH_MAX) : null,
        intent: entry.intent,
        question: entry.question.slice(0, QUESTION_MAX),
        answer: entry.answer === null ? null : entry.answer.slice(0, ANSWER_MAX),
        docPaths: [...entry.docPaths],
        charged: entry.charged,
        cached: entry.cached,
      })
      .returning({ id: mateQuestions.id });
    return row?.id ?? null;
  } catch (error) {
    reportLogError("log", error);
    return null;
  }
}

/** 👍 / 👎 on the seller's own question only. False when there was no such row of theirs (or no table). */
export async function setMateFeedback({ sellerId, questionId, value }: { sellerId: string; questionId: string; value: -1 | 0 | 1 }): Promise<boolean> {
  try {
    const rows = await db
      .update(mateQuestions)
      .set({ feedback: value })
      .where(and(eq(mateQuestions.id, questionId), eq(mateQuestions.sellerId, sellerId)))
      .returning({ id: mateQuestions.id });
    return rows.length > 0;
  } catch (error) {
    reportLogError("feedback", error);
    return false;
  }
}
