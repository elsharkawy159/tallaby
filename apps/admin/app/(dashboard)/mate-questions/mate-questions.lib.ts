import { and, eq, ilike, sql, type SQL } from "drizzle-orm";
import { mateQuestions } from "@workspace/db/schema";
import { firstParam, likePattern, parseAdminListParams } from "@workspace/lib/admin";
import type { DocsPath } from "@workspace/lib/docs/docs-links";

/**
 * Admin › Mate questions (ROADMAP.md F-135e, docs/plans/tallaby-mate.md §5.4):
 * the filters, labels and WHERE conditions of the `mate_questions` list (0204).
 * Pure: the conditions are built here and run by `mate-questions.server.ts`.
 */

export const MATE_QUESTION_FILTERS = ["all", "not_helpful", "no_docs", "off_topic", "health"] as const;
export type MateQuestionFilter = (typeof MATE_QUESTION_FILTERS)[number];

export const MATE_QUESTION_FILTER_LABELS: Record<MateQuestionFilter, string> = {
  all: "All",
  not_helpful: "👎 Not helpful",
  no_docs: "No docs found",
  off_topic: "Off-topic",
  health: "Health",
};

export const MATE_INTENT_LABELS: Record<string, string> = {
  help: "Help",
  health: "Health",
  canned: "Ready answer",
  off_topic: "Off-topic",
};

export const MATE_QUESTIONS_PAGE_SIZE = 50;
/** Search box cap: the question column itself is ≤ 500 chars. */
export const MATE_QUESTION_SEARCH_MAX = 100;
/** The counters cover this many days. */
export const MATE_STATS_DAYS = 30;

export interface MateQuestionListParams {
  filter: MateQuestionFilter;
  q: string | null;
  page: number;
}

export function parseMateQuestionParams(params: Record<string, string | string[] | undefined>): MateQuestionListParams {
  const { q, page } = parseAdminListParams(params);
  const raw = firstParam(params.filter);
  const filter = (MATE_QUESTION_FILTERS as readonly string[]).includes(raw ?? "") ? (raw as MateQuestionFilter) : "all";
  return { filter, q: q ? q.slice(0, MATE_QUESTION_SEARCH_MAX) : null, page };
}

/** "Help" questions Mate found no docs page for (logged with an empty `doc_paths`). */
const noDocsCondition = (): SQL =>
  and(eq(mateQuestions.intent, "help"), sql`cardinality(${mateQuestions.docPaths}) = 0`)!;

/** The tab's condition, or undefined for All. */
export function mateFilterCondition(filter: MateQuestionFilter): SQL | undefined {
  switch (filter) {
    case "not_helpful":
      return eq(mateQuestions.feedback, -1);
    case "no_docs":
      return noDocsCondition();
    case "off_topic":
      return eq(mateQuestions.intent, "off_topic");
    case "health":
      return eq(mateQuestions.intent, "health");
    default:
      return undefined;
  }
}

/** Tab plus search (ILIKE on the question, wildcards escaped). */
export function mateQuestionsWhere({ filter, q }: Pick<MateQuestionListParams, "filter" | "q">): SQL | undefined {
  const conditions = [mateFilterCondition(filter)];
  const term = q?.trim().slice(0, MATE_QUESTION_SEARCH_MAX);
  if (term) conditions.push(ilike(mateQuestions.question, likePattern(term)));
  const present = conditions.filter((c): c is SQL => c !== undefined);
  return present.length ? and(...present) : undefined;
}

/** Counter aggregates over the last MATE_STATS_DAYS days. */
export const mateStatsAggregates = {
  total: sql<number>`count(*)::int`,
  charged: sql<number>`count(*) filter (where ${mateQuestions.charged})::int`,
  cached: sql<number>`count(*) filter (where ${mateQuestions.cached})::int`,
  helpful: sql<number>`count(*) filter (where ${mateQuestions.feedback} = 1)::int`,
  notHelpful: sql<number>`count(*) filter (where ${mateQuestions.feedback} = -1)::int`,
  noDocs: sql<number>`count(*) filter (where ${noDocsCondition()})::int`,
};

const DOCS_PATH_RE = /^\/[a-z0-9-]+\/[a-z0-9-]+(#[a-z0-9-]+)?$/;

/** A logged docs path that is safe to link (`/section/slug`), else null. */
export function toDocsPath(value: string): DocsPath | null {
  return DOCS_PATH_RE.test(value) ? (value as DocsPath) : null;
}

export function formatAskedAt(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Africa/Cairo",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
