import { describe, expect, it } from "vitest";
import { souqPageLinks } from "./souq-paging.lib";

describe("souqPageLinks", () => {
  it("shows ends and neighbours with gaps", () => {
    expect(souqPageLinks(5, 12)).toEqual([1, "gap", 4, 5, 6, "gap", 12]);
  });
  it("handles one page and none", () => {
    expect(souqPageLinks(1, 1)).toEqual([1]);
    expect(souqPageLinks(1, 0)).toEqual([]);
  });
  it("handles the last page", () => {
    expect(souqPageLinks(12, 12)).toEqual([1, "gap", 11, 12]);
  });
  it("clamps a page past the end", () => {
    expect(souqPageLinks(99, 3)).toEqual([1, 2, 3]);
  });
  it("has no gap between touching pages", () => {
    expect(souqPageLinks(2, 4)).toEqual([1, 2, 3, 4]);
  });
});
