import { describe, expect, it, vi } from "vitest";
import { runOnProducts } from "./run-on-products.lib";

const ids = Array.from({ length: 250 }, (_, n) => `p${n}`);
const answer = async (part: string[]) => ({ success: true as const, count: part.length });

describe("runOnProducts", () => {
  it("sends every product, 100 a request, and counts up", async () => {
    const send = vi.fn(answer);
    const progress: number[] = [];
    const { results, unsent } = await runOnProducts(ids, send, (done) => progress.push(done));
    expect(send.mock.calls.map(([part]) => part.length)).toEqual([100, 100, 50]);
    expect(send.mock.calls.flatMap(([part]) => part)).toEqual(ids);
    expect(results.reduce((sum, r) => sum + r.count, 0)).toBe(250);
    expect(progress).toEqual([100, 200, 250]);
    expect(unsent).toEqual([]);
  });

  it("stops where the connection drops or the server refuses, and says what is left", async () => {
    const dropped = vi.fn(answer).mockImplementationOnce(answer).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const first = await runOnProducts(ids, dropped);
    expect(first.results).toHaveLength(1);
    expect(first.unsent).toEqual(ids.slice(100));
    expect(dropped).toHaveBeenCalledTimes(2);

    const refused = await runOnProducts(ids, async (): Promise<{ success: true } | { success: false }> => ({ success: false }));
    expect(refused).toEqual({ results: [], unsent: ids });
  });
});
