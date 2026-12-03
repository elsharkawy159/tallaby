import { describe, expect, it } from "vitest";
import { PAGE_OPTIONS_DEFAULTS } from "@workspace/lib/products/page-options";
import { productSocialProofSchema } from "./social-proof.dto";

const base = { showLiveViews: false, reviews: [] };
const ok = (input: object) => productSocialProofSchema.safeParse({ ...base, ...input }).success;

describe("productSocialProofSchema (0203)", () => {
  it("takes a pre-order with a date, with days or with neither", () => {
    expect(ok({ preorderEnabled: true })).toBe(true);
    expect(ok({ preorderEnabled: true, preorderShipsAt: null, preorderShipsInDays: 15 })).toBe(true);
    const nextMonth = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    expect(ok({ preorderEnabled: true, preorderShipsAt: nextMonth })).toBe(true);
  });

  it("refuses a past date and days out of range", () => {
    expect(ok({ preorderEnabled: true, preorderShipsAt: "2020-01-01" })).toBe(false);
    expect(ok({ preorderEnabled: true, preorderShipsInDays: 0 })).toBe(false);
    expect(ok({ preorderEnabled: true, preorderShipsInDays: 366 })).toBe(false);
  });

  it("leaves what an importer doesn't send undefined, so the saved values stay", () => {
    const parsed = productSocialProofSchema.parse(base);
    for (const key of ["hideWhenOutOfStock", "videos", "pageOptions", "directCheckout", "hideFromListings", "preorderEnabled"] as const) {
      expect(parsed[key]).toBeUndefined();
    }
  });

  it("limits videos and checks the advanced settings", () => {
    expect(ok({ videos: ["a.mp4", "b.mp4"] })).toBe(true);
    expect(ok({ videos: ["a.mp4", "b.mp4", "c.mp4"] })).toBe(false);
    expect(ok({ pageOptions: PAGE_OPTIONS_DEFAULTS })).toBe(true);
    expect(ok({ pageOptions: { ...PAGE_OPTIONS_DEFAULTS, liveViewsMin: 90 } })).toBe(false);
  });
});
