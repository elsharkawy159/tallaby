/** Numbers for a feature's cost and quality test. Not part of `./core`: products import `./core/eval` in tests only. */

/** Prices a usage row again, for example without the provider's cache discount. */
export { costMicroUsd } from "@workspace/ai";

export type Spread = { count: number; average: number; p50: number; p90: number; max: number };

/** Nearest rank: the smallest value that at least `share` of the values don't exceed. */
export function percentile(values: readonly number[], share: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)]!;
}

export function spread(values: readonly number[]): Spread {
  if (!values.length) return { count: 0, average: 0, p50: 0, p90: 0, max: 0 };
  return {
    count: values.length,
    average: values.reduce((sum, value) => sum + value, 0) / values.length,
    p50: percentile(values, 0.5),
    p90: percentile(values, 0.9),
    max: Math.max(...values),
  };
}

/** Runs `work` over the items, a few at a time, keeping their order. */
export async function mapLimit<T, R>(items: readonly T[], limit: number, work: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index]!, index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
