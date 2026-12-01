import { describe, expect, it } from "vitest";
import {
  escapeLikePattern,
  normalizeArabicSearch,
  souqSearchTerms,
} from "./souq-search.lib";

describe("normalizeArabicSearch", () => {
  it("unifies alef forms", () => {
    expect(normalizeArabicSearch("أحذية")).toBe("احذيه");
    expect(normalizeArabicSearch("إحذية")).toBe("احذيه");
    expect(normalizeArabicSearch("احذيه")).toBe("احذيه");
  });
  it("strips diacritics and tatweel", () => {
    expect(normalizeArabicSearch("مَكْتَبَة")).toBe("مكتبه");
    expect(normalizeArabicSearch("هـــدية")).toBe("هديه");
  });
  it("keeps Arabic-Indic digits", () => {
    expect(normalizeArabicSearch("آيفون ١٥")).toBe("ايفون ١٥");
  });
  it("maps alef maksura and lowercases and collapses spaces", () => {
    expect(normalizeArabicSearch("مستشفى")).toBe("مستشفي");
    expect(normalizeArabicSearch(" Nike  AIR ")).toBe("nike air");
  });
});

describe("souqSearchTerms", () => {
  it("drops short terms and dedupes", () => {
    expect(souqSearchTerms("a تيشيرت تيشيرت قطن")).toEqual(["تيشيرت", "قطن"]);
  });
  it("keeps at most 6 terms", () => {
    expect(souqSearchTerms("aa bb cc dd ee ff gg hh ii jj")).toHaveLength(6);
  });
  it("returns [] for null", () => {
    expect(souqSearchTerms(null)).toEqual([]);
  });
});

describe("escapeLikePattern", () => {
  it("escapes backslash, percent and underscore", () => {
    expect(escapeLikePattern("50%_off\\")).toBe("50\\%\\_off\\\\");
  });
});
