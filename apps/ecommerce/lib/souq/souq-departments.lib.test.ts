import { describe, expect, it } from "vitest";
import type { SouqCategoryNode } from "@workspace/lib/souq";
import { souqCategoryName, souqDepartments } from "./souq-departments.lib";

const node = (id: string, slug: string, over: Partial<SouqCategoryNode> = {}): SouqCategoryNode =>
  ({ id, parentId: null, slug, name: slug.toUpperCase(), nameAr: `ar-${slug}`, imageUrl: null, directCount: 1, totalCount: 1, children: [], ...over }) as SouqCategoryNode;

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
