import { aiMessages, db, desc, eq, gte, sellers, sql, stores } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { validateAdminAccess } from "@/lib/auth/admin-auth";
import { isMissingTable } from "../mate-questions/mate-questions.server";
import { AI_MESSAGES_PAGE_SIZE, AI_MESSAGE_STATS_DAYS, aiMessageAggregates, aiMessagesWhere, type AiMessageListParams } from "./ai-messages.lib";

/**
 * Admin reads of `ai_messages` (0225, ROADMAP.md F-187). Server-only (RLS on,
 * no policies: read through Drizzle), read-only, never cached (rule 8).
 * Queries run one after another: the serverless DB pool is small.
 */

export interface AiMessageRow {
  id: string;
  createdAt: string;
  sellerId: string;
  sellerName: string;
  storeName: string | null;
  feature: string;
  model: string | null;
  status: string;
  errorCode: string | null;
  request: string;
  response: string | null;
  mediaCount: number;
  cached: boolean;
  feedback: number;
}

export type AiMessageStats = { total: number; liked: number; disliked: number; failed: number };

export type AiMessagesResult =
  | { status: "ok"; rows: AiMessageRow[]; total: number; stats: AiMessageStats }
  | { status: "migration_missing" }
  | { status: "failed" };

export async function getAiMessages(params: AiMessageListParams): Promise<AiMessagesResult> {
  await validateAdminAccess();
  try {
    const where = aiMessagesWhere(params);
    const since = new Date(Date.now() - AI_MESSAGE_STATS_DAYS * 24 * 60 * 60 * 1000).toISOString();

    const [stats] = await db.select(aiMessageAggregates).from(aiMessages).where(gte(aiMessages.createdAt, since));
    const [count] = await db.select({ total: sql<number>`count(*)::int` }).from(aiMessages).where(where);

    const rows = await db
      .select({
        id: aiMessages.id,
        createdAt: aiMessages.createdAt,
        sellerId: aiMessages.sellerId,
        sellerName: sql<string>`coalesce(nullif(${sellers.businessName}, ''), ${sellers.displayName}, 'Seller')`,
        storeName: stores.name,
        feature: aiMessages.feature,
        model: aiMessages.model,
        status: aiMessages.status,
        errorCode: aiMessages.errorCode,
        request: aiMessages.request,
        response: aiMessages.response,
        mediaCount: aiMessages.mediaCount,
        cached: aiMessages.cached,
        feedback: aiMessages.feedback,
      })
      .from(aiMessages)
      .leftJoin(sellers, eq(sellers.id, aiMessages.sellerId))
      .leftJoin(stores, eq(stores.id, aiMessages.storeId))
      .where(where)
      .orderBy(desc(aiMessages.createdAt), desc(aiMessages.id))
      .limit(AI_MESSAGES_PAGE_SIZE)
      .offset((params.page - 1) * AI_MESSAGES_PAGE_SIZE);

    return {
      status: "ok",
      rows,
      total: count?.total ?? 0,
      stats: { total: stats?.total ?? 0, liked: stats?.liked ?? 0, disliked: stats?.disliked ?? 0, failed: stats?.failed ?? 0 },
    };
  } catch (error) {
    if (isMissingTable(error)) return { status: "migration_missing" };
    logServerError("admin", "AI messages load failed", {}, error);
    return { status: "failed" };
  }
}
