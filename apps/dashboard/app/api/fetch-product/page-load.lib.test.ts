import { describe, expect, it } from "vitest";
import { createPageSlots, PageQueueFullError } from "./page-load.lib";

describe("createPageSlots", () => {
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

  it("runs few at once, queues some, refuses the rest and frees slots after a failure", async () => {
    const withSlot = createPageSlots({ maxActive: 2, maxQueued: 1 });
    const release: Array<() => void> = [];
    let running = 0;
    let most = 0;
    const job = () =>
      withSlot(async () => {
        most = Math.max(most, ++running);
        await new Promise<void>((resolve) => release.push(resolve));
        running--;
      });
    const jobs = [job(), job(), job()];
    await expect(job()).rejects.toBeInstanceOf(PageQueueFullError);
    while (release.length) {
      release.shift()!();
      await tick();
    }
    await Promise.all(jobs);
    expect(most).toBe(2);

    await expect(withSlot(async () => Promise.reject(new Error("x")))).rejects.toThrow("x");
    await expect(withSlot(async () => "ok")).resolves.toBe("ok");
  });
});
