import { describe, expect, it } from "vitest";
import { souqBottomNavTab } from "./souq-nav.lib";

describe("souqBottomNavTab", () => {
  it("maps Souq paths to their tab", () => {
    expect(souqBottomNavTab("/")).toBe("home");
    expect(souqBottomNavTab("/deals")).toBe("deals");
    expect(souqBottomNavTab("/stores")).toBe("stores");
    expect(souqBottomNavTab("/s/yjo")).toBe("stores");
    expect(souqBottomNavTab("/c/electronics")).toBe("categories");
  });
  it("has no active tab on search and other pages", () => {
    expect(souqBottomNavTab("/search")).toBeNull();
    expect(souqBottomNavTab("/dealsx")).toBeNull();
  });
  it("is hidden on the product page (its buy bar)", () => {
    expect(souqBottomNavTab("/p/yjo/shirt")).toBe("hidden");
  });
});
