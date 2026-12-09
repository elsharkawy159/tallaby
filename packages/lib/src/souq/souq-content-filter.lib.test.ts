import { describe, expect, it } from "vitest";
import {
  SOUQ_ADULT_AR_SUBSTRINGS,
  SOUQ_ADULT_AR_WORDS,
  SOUQ_ADULT_CATEGORY_SLUGS,
  SOUQ_ADULT_EN_WORDS,
  SOUQ_ADULT_REGEXES,
  SOUQ_RESTRICTED_AR_SUBSTRINGS,
  SOUQ_RESTRICTED_AR_WORDS,
  SOUQ_RESTRICTED_EN_WORDS,
  SOUQ_RESTRICTED_REGEXES,
  assertSafeTerms,
  souqAdultHeavyStore,
  souqContentFlag,
  type SouqContentFlag,
} from "./souq-content-filter.lib";
import { normalizeArabicSearch } from "./souq-search.lib";

const ADULT = [
  "كاندوم كريستال كامل مستورد 202",
  "لعبة قطعني بوس للمتزوجين فقط",
  "حبوب فيراري الأصلي للرجال لزيادة قوة الانتصاب وتأخير القذف",
  "Levitra، حبوب ليفترا",
  "Hulk gel for penis enlargement",
  "منتجات الصحة الجنسية",
  "Sexy night dress",
  "مستلزمات زوجية",
];
const RESTRICTED = ["Vevix red lingerie", "لانجيري احمر", "Red wine vodka", "بيرة باردة"];
const CLEAN = [
  "Unisex T-shirt",
  "كرسي هزاز خشب",
  "Makute 20V cordless ceramic vibrator",
  "Wine red dress",
  "فستان نبيذي",
  "شنطة كبيرة",
  "شهادة الجنسية",
  "رواية إثارة وتشويق",
  "Essex tea",
];

describe("souqContentFlag", () => {
  it.each(ADULT)("flags %s as adult", (title) => {
    expect(souqContentFlag({ titles: [title] })).toBe("adult");
  });

  it.each(RESTRICTED)("flags %s as restricted", (title) => {
    expect(souqContentFlag({ titles: [title] })).toBe("restricted");
  });

  it.each(CLEAN)("leaves %s alone", (title) => {
    expect(souqContentFlag({ titles: [title] })).toBeNull();
  });

  it("checks every locale's title and the adult category", () => {
    expect(souqContentFlag({ titles: ["حذاء", null, "Condoms pack"] })).toBe("adult");
    expect(souqContentFlag({ titles: ["Shoe"], categorySlug: "sexual-wellness" })).toBe("adult");
    expect(souqContentFlag({ titles: ["Shoe"], categorySlug: "shoes" })).toBeNull();
  });

  it("prefers adult over restricted", () => {
    expect(souqContentFlag({ titles: ["Sexy lingerie"] })).toBe("adult");
  });
});

describe("SQL regexes", () => {
  const sqlFlag = (title: string): SouqContentFlag => {
    const text = normalizeArabicSearch(title);
    if (SOUQ_ADULT_REGEXES.some((re) => new RegExp(re).test(text))) return "adult";
    if (SOUQ_RESTRICTED_REGEXES.some((re) => new RegExp(re).test(text))) return "restricted";
    return null;
  };

  it.each([...ADULT, ...RESTRICTED, ...CLEAN])("agree with the JS matcher on %s", (title) => {
    expect(sqlFlag(title)).toBe(souqContentFlag({ titles: [title] }));
  });

  it("are built from the term lists", () => {
    for (const term of [...SOUQ_ADULT_AR_SUBSTRINGS, ...SOUQ_ADULT_AR_WORDS, ...SOUQ_ADULT_EN_WORDS]) {
      expect(SOUQ_ADULT_REGEXES.join("|")).toContain(term);
    }
    for (const term of [...SOUQ_RESTRICTED_AR_SUBSTRINGS, ...SOUQ_RESTRICTED_AR_WORDS, ...SOUQ_RESTRICTED_EN_WORDS]) {
      expect(SOUQ_RESTRICTED_REGEXES.join("|")).toContain(term);
    }
  });

  it("hold no quote or backslash, so they can be inlined in SQL", () => {
    for (const re of [...SOUQ_ADULT_REGEXES, ...SOUQ_RESTRICTED_REGEXES]) {
      expect(re).not.toMatch(/['\\]/);
    }
  });
});

describe("assertSafeTerms", () => {
  it("accepts every listed term and slug", () => {
    const terms = [
      ...SOUQ_ADULT_AR_SUBSTRINGS,
      ...SOUQ_ADULT_AR_WORDS,
      ...SOUQ_ADULT_EN_WORDS,
      ...SOUQ_RESTRICTED_AR_SUBSTRINGS,
      ...SOUQ_RESTRICTED_AR_WORDS,
      ...SOUQ_RESTRICTED_EN_WORDS,
    ];
    for (const term of terms) expect(term).toMatch(/^[ء-يa-z ]+$/);
    expect(() => assertSafeTerms(terms)).not.toThrow();
    expect(() => assertSafeTerms(SOUQ_ADULT_CATEGORY_SLUGS, "slug")).not.toThrow();
  });

  it("rejects quotes, regex characters and unnormalized Arabic", () => {
    expect(() => assertSafeTerms(["it's"])).toThrow();
    expect(() => assertSafeTerms(["a|b"])).toThrow();
    expect(() => assertSafeTerms(["Sex"])).toThrow();
    expect(() => assertSafeTerms(["زيادة"])).toThrow();
    expect(() => assertSafeTerms(["a'b"], "slug")).toThrow();
  });
});

describe("souqAdultHeavyStore", () => {
  it("needs at least 5 adult products and at least 20% of the active ones", () => {
    expect(souqAdultHeavyStore({ adult: 132, active: 153 })).toBe(true);
    expect(souqAdultHeavyStore({ adult: 5, active: 25 })).toBe(true);
    expect(souqAdultHeavyStore({ adult: 5, active: 26 })).toBe(false);
    expect(souqAdultHeavyStore({ adult: 4, active: 4 })).toBe(false);
  });
});
