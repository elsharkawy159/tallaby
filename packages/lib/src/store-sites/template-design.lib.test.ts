import { describe, expect, it } from "vitest";
import { designSystemForInstall, designSystemKey, isUntouchedDesignSystem } from "./template-design.lib";

const classic = {
  colors: { primary: "#1F4D3A", background: "#ffffff" },
  typography: { headingFont: "Cairo", bodyFont: "Cairo" },
  spacing: { borderRadius: 12 },
};
const vella = {
  colors: { primary: "#7A2E3B", background: "#FBF6F2" },
  typography: { headingFont: "Tajawal", bodyFont: "Tajawal" },
  spacing: { borderRadius: 0 },
};

describe("designSystemKey", () => {
  it("ignores key order, hex case, unset and empty values", () => {
    const shuffled = {
      spacing: { borderRadius: 12, productStage: {} },
      typography: { bodyFont: "Cairo", headingFont: "Cairo", headingFontEn: undefined },
      colors: { background: "#FFFFFF", primary: "#1f4d3a" },
      motion: {},
    };
    expect(designSystemKey(shuffled)).toBe(designSystemKey(classic));
  });
  it("sees any change the seller can make", () => {
    const key = designSystemKey(classic);
    expect(designSystemKey({ ...classic, colors: { ...classic.colors, primary: "#000000" } })).not.toBe(key);
    expect(designSystemKey({ ...classic, typography: { ...classic.typography, headingFont: "Tajawal" } })).not.toBe(key);
    expect(designSystemKey({ ...classic, spacing: { borderRadius: 4 } })).not.toBe(key);
    expect(designSystemKey({ ...classic, motion: { reveal: false } })).not.toBe(key);
  });
  it("is null for a design system that does not parse", () => {
    expect(designSystemKey({ colors: "red" })).toBeNull();
  });
});

describe("isUntouchedDesignSystem", () => {
  it("is true for the current template's design system, in any of its editions, and for the empty one", () => {
    expect(isUntouchedDesignSystem(classic, [classic])).toBe(true);
    expect(isUntouchedDesignSystem(vella, [classic, vella])).toBe(true);
    expect(isUntouchedDesignSystem({}, [classic])).toBe(true);
    expect(isUntouchedDesignSystem({ colors: {}, typography: {}, spacing: {} }, [])).toBe(true);
  });
  it("is false once the seller changed anything", () => {
    expect(isUntouchedDesignSystem({ ...classic, colors: { ...classic.colors, primary: "#ff0000" } }, [classic, vella])).toBe(false);
    expect(isUntouchedDesignSystem(classic, [vella])).toBe(false);
    expect(isUntouchedDesignSystem({ colors: "x" }, [classic])).toBe(false);
  });
});

describe("designSystemForInstall", () => {
  const theirs = { ...classic, colors: { primary: "#ff0000" } } as never;

  it("writes the new template's design system on an untouched store", () => {
    expect(designSystemForInstall(classic as never, vella as never, [classic])).toEqual({ designSystem: vella, keep: false });
  });
  it("keeps the seller's own design system once they changed it", () => {
    expect(designSystemForInstall(theirs, vella as never, [classic])).toEqual({ designSystem: theirs, keep: true });
  });
  it("gives a store with no design system the template's", () => {
    expect(designSystemForInstall(null, vella as never, [classic])).toEqual({ designSystem: vella, keep: false });
  });
});
