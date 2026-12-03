import { describe, expect, it } from "vitest";
import { parsePastedCategories, planPastedCategories } from "./category-paste.lib";

const lines = (text: string) => parsePastedCategories(text).map((l) => [l.level, l.name]);

describe("parsePastedCategories", () => {
  const tree = [
    [0, "Men"],
    [1, "Shoes"],
    [2, "Sneakers"],
    [1, "Bags"],
    [0, "Women"],
  ];

  it("reads two spaces, tabs, four spaces, bullets and dashes the same way", () => {
    expect(lines("Men\n  Shoes\n    Sneakers\n  Bags\nWomen")).toEqual(tree);
    expect(lines("Men\n\tShoes\n\t\tSneakers\n\tBags\nWomen")).toEqual(tree);
    expect(lines("Men\n    Shoes\n        Sneakers\n    Bags\nWomen")).toEqual(tree);
    expect(lines("- Men\n  - Shoes\n    - Sneakers\n  - Bags\n- Women")).toEqual(tree);
    expect(lines("Men\n- Shoes\n-- Sneakers\n-Bags\nWomen")).toEqual(tree);
    expect(lines("• Men\n\t• Shoes\n\t\t• Sneakers\n\t• Bags\n• Women")).toEqual(tree);
  });

  it("reads Arabic, direction marks and Windows line ends, and keeps the line numbers over blank lines", () => {
    expect(parsePastedCategories("‏رجالي\r\n\r\n  ‏- أحذية  رياضية \r\n   \r\nنسائي\r\n")).toEqual([
      { line: 1, name: "رجالي", level: 0 },
      { line: 3, name: "أحذية رياضية", level: 1 },
      { line: 5, name: "نسائي", level: 0 },
    ]);
  });

  it("puts a line indented too far one level below the one above, and an indented first line at the top", () => {
    expect(lines("  Men\n        Shoes\n  Women")).toEqual([
      [0, "Men"],
      [1, "Shoes"],
      [0, "Women"],
    ]);
  });

  it("ignores one stray space, keeps dashes inside a name and skips a lone dash", () => {
    expect(lines("Men\n Women\nT-shirts - new\n-\n")).toEqual([
      [0, "Men"],
      [0, "Women"],
      [0, "T-shirts - new"],
    ]);
    expect(lines("")).toEqual([]);
  });
});

describe("planPastedCategories", () => {
  const existing: { id: string; parentId: string | null; name: string; nameAr: string | null }[] = [
    { id: "men", parentId: null, name: "Men", nameAr: "رجالي" },
    { id: "shoes", parentId: "men", name: "Shoes", nameAr: null },
  ];
  const plan = (text: string, parentId: string | null = null, list = existing) => planPastedCategories(parsePastedCategories(text), list, parentId);

  it("uses a name already in that place, in either language, and one repeated in the list", () => {
    const result = plan("رجالي\n  SHOES\n  Bags\nWomen\n  Shoes\nwomen\n  Shoes\n  Dresses");
    expect(result.rows.map((r) => [r.name, r.isNew, r.parent])).toEqual([
      ["رجالي", false, null],
      ["SHOES", false, "men"],
      ["Bags", true, "men"],
      ["Women", true, null],
      ["Shoes", true, 3],
      ["women", false, null],
      ["Shoes", false, 3],
      ["Dresses", true, 3],
    ]);
    expect(result).toMatchObject({ newCount: 4, error: null, ok: true });
  });

  it("marks lines past level five, counted from the category it goes in", () => {
    const six = "1\n  2\n    3\n      4\n        5\n          6";
    expect(plan(six).rows.map((r) => r.problem)).toEqual([null, null, null, null, null, "tooDeep"]);
    expect(plan(six).ok).toBe(false);
    expect(plan("1\n  2\n    3\n      4", "shoes").rows.map((r) => r.problem)).toEqual([null, null, null, "tooDeep"]);
  });

  it("marks long names, and stops over 200 lines, over the store's limit and with no parent left", () => {
    expect(plan("x".repeat(80)).ok).toBe(true);
    expect(plan(`ok\n${"x".repeat(81)}`).rows.map((r) => r.problem)).toEqual([null, "nameTooLong"]);
    const many = Array.from({ length: 201 }, (_, i) => `n${i}`).join("\n");
    expect(plan(many)).toMatchObject({ error: "tooManyLines", ok: false });
    const full = Array.from({ length: 999 }, (_, i) => ({ id: `c${i}`, parentId: null, name: `c${i}`, nameAr: null }));
    expect(plan("new", null, full).ok).toBe(true);
    expect(plan("new\nnewer", null, full)).toMatchObject({ error: "limit", ok: false });
    // Names already there take no room.
    expect(plan("c1\nc2\nnew", null, full).ok).toBe(true);
    expect(plan("new", "gone")).toMatchObject({ error: "notFound", ok: false });
  });

  it("has nothing to save when everything is there", () => {
    expect(plan("Men\n  Shoes")).toMatchObject({ newCount: 0, error: null, ok: false });
    expect(plan("")).toMatchObject({ rows: [], ok: false });
  });
});
