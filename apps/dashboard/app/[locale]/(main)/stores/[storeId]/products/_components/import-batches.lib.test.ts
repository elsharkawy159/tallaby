import { describe, expect, it } from "vitest";
import { importBatches } from "./import-batches.lib";

const row = (n: number, text = "") => ({ row: n, product: { title: `Product ${n}`, description: text } });

describe("importBatches", () => {
  it("sends 10 rows a request, every row once and in order", () => {
    const rows = Array.from({ length: 1643 }, (_, n) => row(n + 2));
    const batches = importBatches(rows);
    expect(batches).toHaveLength(165);
    expect(Math.max(...batches.map((batch) => batch.length))).toBe(10);
    expect(batches.flat()).toEqual(rows);
  });

  it("keeps long Arabic descriptions well under the 1 MB of a server action", () => {
    const batches = importBatches(Array.from({ length: 30 }, (_, n) => row(n, "وصف ".repeat(8000))));
    for (const batch of batches) expect(Buffer.byteLength(JSON.stringify(batch))).toBeLessThan(450_000);
    expect(batches.flat()).toHaveLength(30);
  });

  it("sends a row over the limit on its own, and nothing for no rows", () => {
    expect(importBatches([row(1), row(2, "x".repeat(500)), row(3)], 10, 300).map((batch) => batch.length)).toEqual([1, 1, 1]);
    expect(importBatches([])).toEqual([]);
  });
});
