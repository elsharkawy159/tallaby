import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTtlMemo } from "./ttl-memo.server";

describe("createTtlMemo", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("serves the stored value until the window ends, then reads again", async () => {
    const memo = createTtlMemo<string, number>(60_000);
    const read = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);

    expect(await memo.get("k", read)).toBe(1);
    vi.advanceTimersByTime(59_999);
    expect(await memo.get("k", read)).toBe(1);
    expect(read).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    expect(await memo.get("k", read)).toBe(2);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("keeps keys apart", async () => {
    const memo = createTtlMemo<string, string>(60_000);
    expect(await memo.get("a", async () => "A")).toBe("A");
    expect(await memo.get("b", async () => "B")).toBe("B");
    expect(await memo.get("a", async () => "other")).toBe("A");
  });

  it("shares one in-flight read between concurrent callers", async () => {
    const memo = createTtlMemo<string, number>(60_000);
    let resolve!: (value: number) => void;
    const read = vi.fn(() => new Promise<number>((r) => (resolve = r)));

    const first = memo.get("k", read);
    const second = memo.get("k", read);
    expect(read).toHaveBeenCalledTimes(1);
    resolve(7);
    expect(await Promise.all([first, second])).toEqual([7, 7]);
  });

  it("does not keep a rejected read", async () => {
    const memo = createTtlMemo<string, number>(60_000);
    const read = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce(3);

    await expect(memo.get("k", read)).rejects.toThrow("down");
    expect(await memo.get("k", read)).toBe(3);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("shares a rejection with callers already waiting, then retries", async () => {
    const memo = createTtlMemo<string, number>(60_000);
    let reject!: (error: Error) => void;
    const read = vi
      .fn<() => Promise<number>>()
      .mockImplementationOnce(() => new Promise<number>((_, r) => (reject = r)))
      .mockResolvedValueOnce(4);

    const first = memo.get("k", read);
    const second = memo.get("k", read);
    reject(new Error("down"));
    await expect(first).rejects.toThrow("down");
    await expect(second).rejects.toThrow("down");
    expect(await memo.get("k", read)).toBe(4);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("clear() forgets every entry", async () => {
    const memo = createTtlMemo<string, number>(60_000);
    const read = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);
    await memo.get("k", read);
    memo.clear();
    expect(await memo.get("k", read)).toBe(2);
  });
});
