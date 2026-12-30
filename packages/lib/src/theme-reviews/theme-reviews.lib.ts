/**
 * Sellers' reviews of themes (ROADMAP.md F-122f, migration 0240). Pure: limits,
 * input checks and the average. Server functions are in `./server`.
 */
import { z } from "zod";

export const THEME_REVIEW_STATUSES = ["pending", "published", "hidden"] as const;
export type ThemeReviewStatus = (typeof THEME_REVIEW_STATUSES)[number];

/** Same caps as the 0240 checks. */
export const THEME_REVIEW_BODY_MAX = 1000;
export const THEME_REVIEW_REPLY_MAX = 1000;
/** Fewer reviews than this show without an average (owner, 2026-12-30). */
export const THEME_REVIEW_MIN_FOR_AVERAGE = 3;

export const THEME_REVIEW_STARS = [1, 2, 3, 4, 5] as const;

/** What the seller sends. The store is checked against the session, and the theme against the store. */
export const themeReviewInputSchema = z.object({
  /** The theme the form was open for: refused if the store has changed its theme since. */
  themeKey: z.string().min(1).max(64),
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().min(1).max(THEME_REVIEW_BODY_MAX),
});
export type ThemeReviewInput = z.input<typeof themeReviewInputSchema>;

/** What an admin decides about one review. */
export const themeReviewDecisionSchema = z.object({
  reviewId: z.uuid(),
  status: z.enum(["published", "hidden"]),
  reply: z
    .string()
    .trim()
    .max(THEME_REVIEW_REPLY_MAX)
    .nullable()
    .transform((value) => value || null),
  /** `writtenAt` of the text the admin read: a review edited since is not decided. */
  writtenAt: z.string().max(40).regex(/^\d{4}-\d{2}-\d{2}[\d:. T+Z-]*$/),
});
export type ThemeReviewDecision = z.input<typeof themeReviewDecisionSchema>;

export type ThemeRating = {
  /** "4.7": one decimal, always. */
  average: string;
  count: number;
};

/** The average of a theme's published reviews; null while there are too few to mean something. */
export function themeRating(ratings: readonly number[]): ThemeRating | null {
  if (ratings.length < THEME_REVIEW_MIN_FOR_AVERAGE) return null;
  const average = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
  return { average: average.toFixed(1), count: ratings.length };
}
