import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFile } from "./read-file.client";

describe("reading a file in its worker", () => {
  const ended = vi.fn();
  let answer: unknown;
  beforeEach(() => {
    vi.useFakeTimers();
    ended.mockClear();
    answer = undefined;
    vi.stubGlobal(
      "Worker",
      class {
        onmessage?: (event: { data: unknown }) => void;
        postMessage() {
          if (answer) this.onmessage?.({ data: answer });
        }
        terminate = ended;
      },
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("gives up after 30 seconds, and ends the worker", async () => {
    const read = readFile(new File(["x"], "a.xlsx"));
    await vi.advanceTimersByTimeAsync(29_000);
    expect(ended).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(ended).toHaveBeenCalledOnce();
    expect(await read).toEqual({ ok: false, error: "unreadable" });
  });

  it("leaves no timer behind when it was read", async () => {
    answer = { ok: true, sheets: [] };
    expect(await readFile(new File(["x"], "a.xlsx"))).toEqual(answer);
    expect(ended).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
});
