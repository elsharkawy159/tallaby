import { describe, expect, it } from "vitest";
import { isWritableStore, preselectedStoreId, themeLinkPath } from "./use-theme.lib";

describe("themeLinkPath", () => {
  it("builds the canonical link", () => {
    expect(themeLinkPath({ theme: "vella" })).toBe("/themes/use?theme=vella");
    expect(themeLinkPath({ theme: "tallaby-classic", edition: "home-decor" })).toBe("/themes/use?theme=tallaby-classic&edition=home-decor");
  });

  it("drops a malformed edition and anything else in the query", () => {
    for (const edition of ["", "Home", "a b", "a/b", "x".repeat(61), ["a", "b"], null, undefined]) {
      expect(themeLinkPath({ theme: "vella", edition }), String(edition)).toBe("/themes/use?theme=vella");
    }
    expect(themeLinkPath({ theme: "vella", next: "//evil.com", store: "1" } as never)).toBe("/themes/use?theme=vella");
  });

  it("is null without a well-formed theme key", () => {
    for (const theme of [undefined, null, "", "-vella", "Vella", "a&b", "../x", "//evil.com", "x".repeat(64), ["vella", "x"], 4]) {
      expect(themeLinkPath({ theme }), String(theme)).toBeNull();
    }
  });
});

describe("preselectedStoreId", () => {
  const store = (id: string, status: string, templateChosen: boolean) => ({ id, status, templateChosen });

  it("chooses the only store that can be changed", () => {
    expect(preselectedStoreId([store("a", "active", true)])).toBe("a");
    expect(preselectedStoreId([store("a", "archived", false), store("b", "active", true), store("c", "suspended", false)])).toBe("b");
  });

  it("with several, chooses the only one with no theme yet", () => {
    expect(preselectedStoreId([store("a", "active", true), store("b", "active", false)])).toBe("b");
    expect(preselectedStoreId([store("a", "active", false), store("b", "active", false)])).toBeNull();
    expect(preselectedStoreId([store("a", "active", true), store("b", "active", true)])).toBeNull();
  });

  it("never chooses a read-only store", () => {
    expect(preselectedStoreId([])).toBeNull();
    expect(preselectedStoreId([store("a", "archived", false)])).toBeNull();
    expect(isWritableStore({ status: "suspended" })).toBe(false);
    expect(isWritableStore({ status: "active" })).toBe(true);
  });
});
