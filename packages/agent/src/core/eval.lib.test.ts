import { describe, expect, it } from "vitest";
import { mapLimit, percentile, spread } from "./eval.lib";

describe("eval numbers", () => {
  it("gives the average, middle, p90 and highest", () => {
    expect(spread([10, 1, 2, 3, 4, 5, 6, 7, 8, 9])).toEqual({ count: 10, average: 5.5, p50: 5, p90: 9, max: 10 });
    expect(spread([])).toEqual({ count: 0, average: 0, p50: 0, p90: 0, max: 0 });
    expect(percentile([7], 0.9)).toBe(7);
  });

  it("keeps the order and the limit", async () => {
    let running = 0;
    let most = 0;
    const result = await mapLimit([3, 1, 2, 0], 2, async (value) => {
      most = Math.max(most, ++running);
      await new Promise((done) => setTimeout(done, value));
      running--;
      return value * 2;
    });
    expect(result).toEqual([6, 2, 4, 0]);
    expect(most).toBe(2);
  });
});
