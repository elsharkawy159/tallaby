import { beforeEach, describe, expect, it, vi } from "vitest";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;
let lib: typeof import("./ai-feedback.lib");

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return { data, getItem: (key: string) => data[key] ?? null, setItem: (key: string, value: string) => void (data[key] = value) };
}

beforeEach(async () => {
  vi.resetModules();
  lib = await import("./ai-feedback.lib");
});

describe("claimAiFeedback", () => {
  const yes = () => 0;

  it("asks on some replies only, and never without a saved reply", () => {
    const storage = memory();
    expect(lib.claimAiFeedback("a", { storage, random: () => 0.9, now: () => NOW })).toBe(false);
    expect(lib.claimAiFeedback(null, { storage, random: yes, now: () => NOW })).toBe(false);
    expect(storage.data).toEqual({});
    expect(lib.claimAiFeedback("a", { storage, random: yes, now: () => NOW })).toBe(true);
  });

  it("asks at most once a day", () => {
    const storage = memory();
    expect(lib.claimAiFeedback("a", { storage, random: yes, now: () => NOW })).toBe(true);
    expect(lib.claimAiFeedback("b", { storage, random: yes, now: () => NOW + DAY - 1 })).toBe(false);
    expect(lib.claimAiFeedback("c", { storage, random: yes, now: () => NOW + DAY })).toBe(true);
  });

  it("keeps the limit when storage is blocked, and ignores a time in the future", () => {
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(lib.claimAiFeedback("a", { storage: blocked, random: yes, now: () => NOW })).toBe(true);
    expect(lib.claimAiFeedback("b", { storage: blocked, random: yes, now: () => NOW + 1 })).toBe(false);
    const future = memory({ [lib.AI_FEEDBACK_KEY]: String(NOW + 10 * DAY) });
    expect(lib.claimAiFeedback("c", { storage: future, random: yes, now: () => NOW + 2 * DAY })).toBe(true);
  });
});
