import { db, desc, eq, gte, mateQuestions, sellers, sql, stores } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { validateAdminAccess } from "@/lib/auth/admin-auth";
import {
  MATE_QUESTIONS_PAGE_SIZE,
  MATE_STATS_DAYS,
  mateQuestionsWhere,
  mateStatsAggregates,
  type MateQuestionListParams,
} from "./mate-questions.lib";

/**
 * Admin reads of `mate_questions` (0204, ROADMAP.md F-135e). Server-only (RLS
 * on, no policies: read through Drizzle), read-only, never cached (rule 8).
 * Queries run one after another: the serverless DB pool is small.
 */

export interface MateQuestionRow {
  id: string;
  createdAt: string;
  sellerId: string;
  sellerName: string;
  storeName: string | null;
  locale: string;
  pagePath: string | null;
  intent: string;
  question: string;
  answer: string | null;
  docPaths: string[];
  charged: boolean;
  cached: boolean;
  feedback: number;
}

export interface MateQuestionStats {
  total: number;
  charged: number;
  cached: number;
  helpful: number;
  notHelpful: number;
  noDocs: number;
}

export type MateQuestionsResult =
  | { status: "ok"; rows: MateQuestionRow[]; total: number; stats: MateQuestionStats }
  | { status: "migration_missing" }
  | { status: "failed" };

/** Postgres undefined_table, also when wrapped by Drizzle: migration 0204 is missing. */
export function isMissingTable(error: unknown): boolean {
  let e: unknown = error;
  for (let i = 0; e && i < 4; i++) {
    if ((e as { code?: unknown }).code === "42P01") return true;
    e = (e as { cause?: unknown }).cause;
  }
  return false;
}

const toInt = (value: unknown) => Number(value ?? 0) || 0;

export async function getMateQuestions(params: MateQuestionListParams): Promise<MateQuestionsResult> {
  await validateAdminAccess();
  try {
    const where = mateQuestionsWhere(params);
    const since = new Date(Date.now() - MATE_STATS_DAYS * 24 * 60 * 60 * 1000).toISOString();

    const [stats] = await db.select(mateStatsAggregates).from(mateQuestions).where(gte(mateQuestions.createdAt, since));
    const [count] = await db.select({ total: sql<number>`count(*)::int` }).from(mateQuestions).where(where);

    const rows = await db
      .select({
        id: mateQuestions.id,
        createdAt: mateQuestions.createdAt,
        sellerId: mateQuestions.sellerId,
        sellerName: sql<string>`coalesce(nullif(${sellers.businessName}, ''), ${sellers.displayName}, 'Seller')`,
        storeName: stores.name,
        locale: mateQuestions.locale,
        pagePath: mateQuestions.pagePath,
        intent: mateQuestions.intent,
        question: mateQuestions.question,
        answer: mateQuestions.answer,
        docPaths: mateQuestions.docPaths,
        charged: mateQuestions.charged,
        cached: mateQuestions.cached,
        feedback: mateQuestions.feedback,
      })
      .from(mateQuestions)
      .leftJoin(sellers, eq(sellers.id, mateQuestions.sellerId))
      .leftJoin(stores, eq(stores.id, mateQuestions.storeId))
      .where(where)
      .orderBy(desc(mateQuestions.createdAt), desc(mateQuestions.id))
      .limit(MATE_QUESTIONS_PAGE_SIZE)
      .offset((params.page - 1) * MATE_QUESTIONS_PAGE_SIZE);

    return {
      status: "ok",
      rows,
      total: toInt(count?.total),
      stats: {
        total: toInt(stats?.total),
        charged: toInt(stats?.charged),
        cached: toInt(stats?.cached),
        helpful: toInt(stats?.helpful),
        notHelpful: toInt(stats?.notHelpful),
        noDocs: toInt(stats?.noDocs),
      },
    };
  } catch (error) {
    if (isMissingTable(error)) return { status: "migration_missing" };
    logServerError("admin", "mate questions load failed", {}, error);
    return { status: "failed" };
  }
}
