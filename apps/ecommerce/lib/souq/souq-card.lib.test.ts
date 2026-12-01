import { describe, expect, it } from "vitest";
import { souqOrderCountFloor } from "./souq-card.lib";

describe("souqOrderCountFloor", () => {
  it("shows nothing under 10 or for bad input", () => {
    for (const n of [0, 1, 9, 9.99, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(souqOrderCountFloor(n)).toBeNull();
    }
  });

  it("rounds down to 10, 20, 50, 100, 200, 500, 1000 …", () => {
    const cases: [number, number][] = [
      [10, 10],
      [19, 10],
      [20, 20],
      [49, 20],
      [50, 50],
      [99, 50],
      [100, 100],
      [120, 100],
      [199, 100],
      [200, 200],
      [499, 200],
      [500, 500],
      [999, 500],
      [1000, 1000],
      [2600, 2000],
      [73_000, 50_000],
    ];
    for (const [input, expected] of cases) expect(souqOrderCountFloor(input)).toBe(expected);
  });

  it("never shows more than the real count", () => {
    for (let n = 10; n < 5000; n += 7) {
      const shown = souqOrderCountFloor(n)!;
      expect(shown).toBeLessThanOrEqual(n);
      expect(shown * 2.5).toBeGreaterThan(n);
    }
  });
});
