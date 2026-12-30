/** Scorecards: what reviewers rate, and the score it makes (0244). Pure. */
import { z } from "zod";

export const MAX_RATING = 5;
export const MAX_CRITERIA = 12;

export const criterionSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).default(""),
  /** Percent. All of them make 100. */
  weight: z.number().int().min(1).max(100),
  /** The reviewer must say why. */
  explain: z.boolean().default(false),
});
export type Criterion = z.infer<typeof criterionSchema>;

/** Empty: the job has no scorecard yet. */
export const scorecardSchema = z
  .array(criterionSchema)
  .max(MAX_CRITERIA)
  .refine((criteria) => new Set(criteria.map(({ id }) => id)).size === criteria.length);

export const totalWeight = (criteria: readonly Criterion[]) => criteria.reduce((sum, { weight }) => sum + weight, 0);
export const isWholeScorecard = (criteria: readonly Criterion[]) => criteria.length > 0 && totalWeight(criteria) === 100;

export type Ratings = Record<string, { rating: number | null; note: string }>;
export const ratingsSchema = z.record(z.uuid(), z.object({ rating: z.number().int().min(1).max(MAX_RATING).nullable(), note: z.string().trim().max(1000).default("") }));

/** Criteria that still need a rating, or the reason they ask for. One without a rating is never a zero. */
export const unratedCriteria = (criteria: readonly Criterion[], ratings: Ratings): string[] =>
  criteria.filter(({ id, explain }) => !ratings[id]?.rating || (explain && !ratings[id].note.trim())).map(({ id }) => id);

/** 0 to 100, or null until every criterion is rated: Σ weight × rating ÷ highest rating. */
export function reviewScore(criteria: readonly Criterion[], ratings: Ratings): number | null {
  if (!isWholeScorecard(criteria) || unratedCriteria(criteria, ratings).length > 0) return null;
  return Math.round((criteria.reduce((sum, { id, weight }) => sum + weight * ratings[id]!.rating!, 0) / MAX_RATING) * 100) / 100;
}
