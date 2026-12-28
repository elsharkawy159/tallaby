import { and, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { aiMessages } from "@workspace/db/schema";
import { firstParam, likePattern, parseAdminListParams } from "@workspace/lib/admin";
import { AI_FEATURE_LABELS } from "../ai-usage/ai-usage.lib";

/**
 * Admin › AI › Messages (ROADMAP.md F-187): the filters and WHERE conditions of
 * the `ai_messages` list (0225). Pure: run by `ai-messages.server.ts`.
 */

export const AI_MESSAGE_FILTERS = ["all", "disliked", "liked", "failed"] as const;
export type AiMessageFilter = (typeof AI_MESSAGE_FILTERS)[number];

export const AI_MESSAGE_FILTER_LABELS: Record<AiMessageFilter, string> = {
  all: "All",
  disliked: "Disliked",
  liked: "Liked",
  failed: "Failed",
};

export const AI_MESSAGES_PAGE_SIZE = 50;
export const AI_MESSAGE_SEARCH_MAX = 100;
/** The counters cover this many days. */
export const AI_MESSAGE_STATS_DAYS = 30;

export interface AiMessageListParams {
  filter: AiMessageFilter;
  /** A tool's usage name (`edit_with_ai`), or null for all. */
  feature: string | null;
  q: string | null;
  page: number;
}

export function parseAiMessageParams(params: Record<string, string | string[] | undefined>): AiMessageListParams {
  const { q, page } = parseAdminListParams(params);
  const filter = firstParam(params.filter) ?? "";
  const feature = firstParam(params.feature) ?? "";
  return {
    filter: (AI_MESSAGE_FILTERS as readonly string[]).includes(filter) ? (filter as AiMessageFilter) : "all",
    feature: Object.hasOwn(AI_FEATURE_LABELS, feature) ? feature : null,
    q: q ? q.slice(0, AI_MESSAGE_SEARCH_MAX) : null,
    page,
  };
}

function filterCondition(filter: AiMessageFilter): SQL | undefined {
  switch (filter) {
    case "disliked":
      return eq(aiMessages.feedback, -1);
    case "liked":
      return eq(aiMessages.feedback, 1);
    case "failed":
      return eq(aiMessages.status, "error");
    default:
      return undefined;
  }
}

/** Tab, tool and search (ILIKE on both texts, wildcards escaped). */
export function aiMessagesWhere({ filter, feature, q }: Omit<AiMessageListParams, "page">): SQL | undefined {
  const term = q?.trim().slice(0, AI_MESSAGE_SEARCH_MAX);
  const present = [
    filterCondition(filter),
    feature ? eq(aiMessages.feature, feature) : undefined,
    term ? or(ilike(aiMessages.request, likePattern(term)), ilike(aiMessages.response, likePattern(term))) : undefined,
  ].filter((condition): condition is SQL => condition !== undefined);
  return present.length ? and(...present) : undefined;
}

/** Counter aggregates over the last AI_MESSAGE_STATS_DAYS days. */
export const aiMessageAggregates = {
  total: sql<number>`count(*)::int`,
  liked: sql<number>`count(*) filter (where ${aiMessages.feedback} = 1)::int`,
  disliked: sql<number>`count(*) filter (where ${aiMessages.feedback} = -1)::int`,
  failed: sql<number>`count(*) filter (where ${aiMessages.status} = 'error')::int`,
};

/** A tool's answer is JSON: indented when whole. A cut one, and a chat's reply, stay as saved. */
export function readableResponse(response: string): { text: string; json: boolean } {
  if (!/^[[{]/.test(response)) return { text: response, json: false };
  try {
    return { text: JSON.stringify(JSON.parse(response), null, 2), json: true };
  } catch {
    return { text: response, json: true };
  }
}
