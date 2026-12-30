import { describe, expect, it } from "vitest";
import { THEME_REVIEW_BODY_MAX, themeRating, themeReviewDecisionSchema, themeReviewInputSchema } from "./theme-reviews.lib";

describe("a seller's review", () => {
  const input = { themeKey: "vella", rating: 5, body: "  Easy to edit.  " };

  it("needs a theme, whole stars from 1 to 5 and some text", () => {
    expect(themeReviewInputSchema.parse(input)).toEqual({ themeKey: "vella", rating: 5, body: "Easy to edit." });
    for (const change of [{ rating: 0 }, { rating: 6 }, { rating: 4.5 }, { rating: "5" }, { body: " \n " }, { body: "a".repeat(THEME_REVIEW_BODY_MAX + 1) }, { themeKey: "" }]) {
      expect(themeReviewInputSchema.safeParse({ ...input, ...change }).success, JSON.stringify(change)).toBe(false);
    }
  });
});

describe("an admin's decision", () => {
  const decision = { reviewId: "11111111-1111-4111-8111-111111111111", status: "published", reply: " ", writtenAt: "2026-12-30 09:15:22.123456+00" };

  it("publishes or hides, and an empty answer is no answer", () => {
    expect(themeReviewDecisionSchema.parse(decision)).toEqual({ ...decision, reply: null });
    expect(themeReviewDecisionSchema.safeParse({ ...decision, status: "pending" }).success).toBe(false);
    expect(themeReviewDecisionSchema.safeParse({ ...decision, writtenAt: "now()" }).success).toBe(false);
  });
});

describe("themeRating", () => {
  it("has no average before 3 reviews", () => {
    expect(themeRating([])).toBeNull();
    expect(themeRating([5, 5])).toBeNull();
  });

  it("shows one decimal", () => {
    expect(themeRating([5, 5, 5])).toEqual({ average: "5.0", count: 3 });
    expect(themeRating([5, 4, 4])).toEqual({ average: "4.3", count: 3 });
  });
});
