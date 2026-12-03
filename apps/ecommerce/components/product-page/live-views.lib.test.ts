import { describe, expect, it } from "vitest";
import { liveViewsBase, nextLiveViews } from "./live-views.lib";

describe("live views", () => {
  it("starts from a stable number per product", () => {
    const id = "6f1c2a9e-1b2c-4d5e-8f90-123456789abc";
    expect(liveViewsBase(id)).toBe(liveViewsBase(id));
    for (const sample of [id, "a", "another-product-id", ""]) {
      const base = liveViewsBase(sample);
      expect(base).toBeGreaterThanOrEqual(6);
      expect(base).toBeLessThanOrEqual(35);
    }
  });

  it("stays inside the seller's range", () => {
    const range = { min: 20, max: 70 };
    for (const id of ["a", "b", "another-product-id"]) {
      const base = liveViewsBase(id, range);
      expect(base).toBeGreaterThanOrEqual(20);
      expect(base).toBeLessThanOrEqual(70);
    }
    expect(liveViewsBase("a", { min: 5, max: 5 })).toBe(5);
    expect(nextLiveViews(70, 50, 0.99, range)).toBe(70);
    expect(nextLiveViews(20, 50, 0, range)).toBe(20);
    expect(nextLiveViews(40, 50, 0.99, range)).toBe(42);
  });

  it("drifts by at most 2 and stays in the band around the base", () => {
    expect(nextLiveViews(10, 10, 0)).toBe(8);
    expect(nextLiveViews(10, 10, 0.99)).toBe(12);
    expect(nextLiveViews(18, 10, 0.99)).toBe(18);
    expect(nextLiveViews(2, 10, 0)).toBe(2);
    expect(nextLiveViews(3, 6, 0)).toBe(2);
  });
});
