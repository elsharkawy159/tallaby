import { describe, expect, it } from "vitest";
import type { SouqCategoryNode } from "@workspace/lib/souq";
import { souqCategoryName, souqDepartments, souqDrawerDepartments, souqOverflowStart } from "./souq-departments.lib";

const node = (id: string, slug: string, over: Partial<SouqCategoryNode> = {}): SouqCategoryNode =>
  ({ id, parentId: null, slug, name: slug.toUpperCase(), nameAr: `ar-${slug}`, imageUrl: null, image: null, directCount: 1, totalCount: 1, children: [], ...over }) as SouqCategoryNode;

describe("souqDepartments", () => {
  it("names in the page locale with fallback", () => {
    expect(souqCategoryName(node("1", "a"), "ar")).toBe("ar-a");
    expect(souqCategoryName(node("1", "a"), "en")).toBe("A");
    expect(souqCategoryName(node("1", "a", { nameAr: "" }), "ar")).toBe("A");
    expect(souqCategoryName(node("1", "a", { name: "" }), "en")).toBe("ar-a");
  });
  it("links an empty single-child wrapper to its only child", () => {
    const child = node("2", "kid");
    const root = node("1", "wrap", { directCount: 0, totalCount: 1, children: [child] });
    const [d] = souqDepartments([root], "en");
    expect(d!.href).toBe("/en/c/kid");
    expect(d!.children[0]!.href).toBe("/en/c/kid");
  });
  it("keeps two levels of children below a department", () => {
    const g = node("4", "g", { children: [node("5", "deep")] });
    const root = node("1", "r", { children: [node("3", "c", { children: [g] })] });
    const [d] = souqDepartments([root], "ar");
    expect(d!.children[0]!.children[0]!.children).toEqual([]);
  });
});

describe("department nav data", () => {
  it("carries the own slug and the subtree count", () => {
    const child = node("2", "kid", { totalCount: 7 });
    const root = node("1", "wrap", { directCount: 0, totalCount: 7, children: [child] });
    const [d] = souqDepartments([root], "ar");
    expect(d!.slug).toBe("wrap");
    expect(d!.count).toBe(7);
    expect(d!.href).toBe("/c/kid");
  });

  it("keeps one level of children for the drawer, without changing the input", () => {
    const root = node("1", "r", { children: [node("3", "c", { children: [node("4", "g")] })] });
    const items = souqDepartments([root], "en");
    const drawer = souqDrawerDepartments(items);
    expect(drawer[0]!.children[0]!.label).toBe("C");
    expect(drawer[0]!.children[0]!.children).toEqual([]);
    expect(items[0]!.children[0]!.children).toHaveLength(1);
  });
});

describe("souqOverflowStart", () => {
  it("returns the length when every item is on the first line", () => {
    expect(souqOverflowStart([0, 0, 0])).toBe(3);
    expect(souqOverflowStart([])).toBe(0);
  });
  it("returns the first item on a later line", () => {
    expect(souqOverflowStart([0, 0, 40, 40, 80])).toBe(2);
    expect(souqOverflowStart([0, 40])).toBe(1);
  });
  it("ignores sub-pixel rounding on the same line", () => {
    expect(souqOverflowStart([0, 0.5, 1, 0])).toBe(4);
  });
});
