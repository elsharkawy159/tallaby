import { describe, expect, it } from "vitest";
import { parseSouqQuery, type SouqCategoryNode } from "@workspace/lib/souq";
import { souqSearchScope } from "./souq-search-scope.lib";

const node = (id: string, slug: string, over: Partial<SouqCategoryNode> = {}): SouqCategoryNode =>
  ({ id, parentId: null, slug, name: slug, nameAr: slug, imageUrl: null, image: null, directCount: 1, totalCount: 1, children: [], ...over }) as SouqCategoryNode;

const phones = node("2", "phones", { children: [node("3", "cases")] });
const tree = [node("1", "electronics", { children: [phones] }), node("9", "fashion")];

describe("souqSearchScope", () => {
  it("searches everything without dept", () => {
    const r = souqSearchScope(tree, parseSouqQuery({ q: "x" }), "ar");
    expect(r).toMatchObject({ dept: null, scope: {}, redirectTo: null });
  });

  it("scopes a search to the department's whole subtree", () => {
    const r = souqSearchScope(tree, parseSouqQuery({ q: "case", dept: "electronics" }), "ar");
    expect(r.dept?.id).toBe("1");
    expect(r.scope.categoryIds).toEqual(["1", "2", "3"]);
    expect(r.query.dept).toBe("electronics");
    expect(r.redirectTo).toBeNull();
  });

  it("works for a sub-category slug too", () => {
    expect(souqSearchScope(tree, parseSouqQuery({ q: "x", dept: "phones" }), "en").scope.categoryIds).toEqual(["2", "3"]);
  });

  it("drops an unknown dept and searches everything", () => {
    const r = souqSearchScope(tree, parseSouqQuery({ q: "x", dept: "nope" }), "ar");
    expect(r.dept).toBeNull();
    expect(r.query.dept).toBeNull();
    expect(r.scope).toEqual({});
  });

  it("sends a scope without words to the department page", () => {
    expect(souqSearchScope(tree, parseSouqQuery({ dept: "fashion" }), "ar").redirectTo).toBe("/c/fashion");
    expect(souqSearchScope(tree, parseSouqQuery({ dept: "fashion" }), "en").redirectTo).toBe("/en/c/fashion");
  });
});
