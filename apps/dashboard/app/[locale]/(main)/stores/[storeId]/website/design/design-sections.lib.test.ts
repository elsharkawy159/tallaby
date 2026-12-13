import { describe, expect, it } from "vitest";
import { DESIGN_SECTIONS, designSectionFromHash } from "./design-sections.lib";

describe("DESIGN_SECTIONS (tabs and the phone dropdown)", () => {
  it("lists the sub-pages in order", () => {
    expect(DESIGN_SECTIONS.map((s) => s.id)).toEqual(["brand", "colors", "typography", "buttons", "layout", "loading"]);
  });
});

describe("designSectionFromHash (deep links)", () => {
  it("opens the sub-page a hash names, with or without #", () => {
    expect(designSectionFromHash("#colors")).toBe("colors");
    expect(designSectionFromHash("loading")).toBe("loading");
  });

  it("ignores an empty or unknown hash", () => {
    expect(designSectionFromHash("")).toBeNull();
    expect(designSectionFromHash("#")).toBeNull();
    expect(designSectionFromHash("#hero")).toBeNull();
  });
});
