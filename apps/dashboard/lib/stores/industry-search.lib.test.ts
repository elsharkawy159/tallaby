import { describe, expect, it } from "vitest";
import { INDUSTRY_CATALOG } from "./industry-catalog.lib";
import { POPULAR_INDUSTRIES } from "./industry-popular.lib";
import { cleanIndustryText, exactIndustry, isForbiddenIndustry, normalizeIndustryText, searchIndustries } from "./industry-search.lib";

const ids = (query: string, limit?: number) => searchIndustries(INDUSTRY_CATALOG, query, limit).map((entry) => entry.id);

describe("normalizeIndustryText", () => {
  it("removes tashkeel and tatweel and unifies alef, taa marbuta, alef maqsura and hamza", () => {
    expect(normalizeIndustryText("أَدَوَاتُ")).toBe("ادوات");
    expect(normalizeIndustryText("إكسسوارات آمنة")).toBe("اكسسوارات امنه");
    expect(normalizeIndustryText("حلـــوى")).toBe("حلوي");
    expect(normalizeIndustryText("مؤسسة بيئة")).toBe("موسسه بييه");
  });

  it("lower-cases Latin and keeps only letters and digits", () => {
    expect(normalizeIndustryText("  Men's   T-Shirts! ")).toBe("men s t shirts");
    expect(normalizeIndustryText("3D")).toBe("3d");
  });
});

describe("cleanIndustryText", () => {
  it("trims, collapses spaces and caps at 60 characters", () => {
    expect(cleanIndustryText("  عطور   فرنسية ")).toBe("عطور فرنسية");
    expect(cleanIndustryText("a".repeat(70))).toHaveLength(60);
    expect(cleanIndustryText(undefined)).toBe("");
  });
});

describe("searchIndustries", () => {
  it("finds Arabic whatever the alef, hamza or tashkeel", () => {
    expect(ids("عُطُور")[0]).toBe("perfumes");
    expect(ids("اكسسوارات")).toContain("jewelry");
    expect(ids("إكسسوارات")).toEqual(ids("اكسسوارات"));
    expect(ids("أثاث")[0]).toBe("furniture");
  });

  it("finds English, case-insensitive", () => {
    expect(ids("Perf")[0]).toBe("perfumes");
    expect(ids("laptop")[0]).toBe("computers");
  });

  it("finds synonyms sellers type", () => {
    expect(ids("موبايلات")).toEqual(expect.arrayContaining(["mobile-accessories", "mobile-phones"]));
    expect(ids("هاندميد")[0]).toBe("handmade");
    expect(ids("abaya")[0]).toBe("abayas");
    expect(ids("كوتشي")[0]).toBe("sneakers");
  });

  it("matches a word without its Arabic article", () => {
    expect(ids("العطور")[0]).toBe("perfumes");
    expect(ids("بشرة")).toContain("skincare");
  });

  it("ranks a name that starts with the query before keyword matches", () => {
    const startsWith = searchIndustries(INDUSTRY_CATALOG, "ملابس").map((entry) => normalizeIndustryText(entry.ar).startsWith("ملابس"));
    // Every "ملابس …" name first, then the rest.
    expect(startsWith.slice(0, startsWith.indexOf(false))).not.toContain(false);
    expect(startsWith.slice(startsWith.indexOf(false))).not.toContain(true);
    expect(startsWith.filter(Boolean).length).toBeGreaterThan(3);
  });

  it("caps the results and finds nothing for an empty query or nonsense", () => {
    expect(ids("a", 5)).toHaveLength(5);
    expect(ids("   ")).toEqual([]);
    expect(ids("zzqqxx")).toEqual([]);
  });

  it("knows an exact name", () => {
    expect(exactIndustry(INDUSTRY_CATALOG, "عبايات")?.id).toBe("abayas");
    expect(exactIndustry(INDUSTRY_CATALOG, "perfumes")?.id).toBe("perfumes");
    expect(exactIndustry(INDUSTRY_CATALOG, "عطور فرنسية")).toBeNull();
  });
});

describe("POPULAR_INDUSTRIES", () => {
  it("starts with the general store; all 13 are marked popular and all in the catalogue", () => {
    expect(POPULAR_INDUSTRIES).toHaveLength(13);
    expect(INDUSTRY_CATALOG[0]).toMatchObject({ id: "general-store", ar: "متجر عام" });
    expect(POPULAR_INDUSTRIES.every((entry) => entry.popular)).toBe(true);
    expect(INDUSTRY_CATALOG.filter((entry) => entry.popular).map((entry) => entry.id)).toEqual(POPULAR_INDUSTRIES.map((e) => e.id));
  });
});

describe("isForbiddenIndustry", () => {
  it.each([
    "خمور", "متجر الخمور", "Vape shop", "vapes", "sex toys", "شيشة", "معسل وشيشه", "hookah", "Casino", "مراهنات رياضية",
    "حشيش", "cigarettes", "pork", "لحم خنزير", "tarot", "سحر أسود", "أسلحة", "ammunition", "loans", "قروض", "escort service", "adult content",
  ])("refuses %s", (text) => {
    expect(isForbiddenIndustry(text)).toBe(true);
  });

  it.each([
    "عطور", "عطور فرنسية", "أحمر خمري", "unisex clothes", "قلم رصاص", "glue gun", "massage gun", "مسدس شمع", "Ford Escort parts",
    "سحر الشرق", "خمار", "عبايات", "بخور", "مشروبات", "adult diapers", "Essex", "بيرة بالشعير",
  ])("allows %s", (text) => {
    expect(isForbiddenIndustry(text)).toBe(false);
  });
});
