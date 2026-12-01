import { describe, expect, it } from "vitest";
import { signupIndustry } from "./signup-industry.lib";

describe("signupIndustry", () => {
  it("saves a STORE_INDUSTRIES pick as before", () => {
    expect(signupIndustry({ industry: "fashion" })).toEqual({
      ok: true,
      category: { storeCategory: "Fashion", storeCategoryAr: "أزياء وملابس" },
      industryId: "fashion",
      industryPick: null,
    });
  });

  it("saves a catalogue pick with a parent as the parent industry, keeping the pick", () => {
    // The same columns as picking "fashion", so templates, settings and the niche keep working.
    expect(signupIndustry({ industry: "abayas" })).toEqual({
      ok: true,
      category: { storeCategory: "Fashion", storeCategoryAr: "أزياء وملابس" },
      industryId: "fashion",
      industryPick: "abayas",
    });
    expect(signupIndustry({ industry: "perfumes" })).toMatchObject({
      category: { storeCategory: "Beauty & Cosmetics", storeCategoryAr: "تجميل ومستحضرات" },
      industryId: "beauty",
      industryPick: "perfumes",
    });
  });

  it("saves a catalogue pick without a parent by its own names, with no pick", () => {
    expect(signupIndustry({ industry: "building-materials" })).toEqual({
      ok: true,
      category: { storeCategory: "Building materials", storeCategoryAr: "مواد بناء" },
      industryId: null,
      industryPick: null,
    });
  });

  it("saves typed words in the column of their script", () => {
    expect(signupIndustry({ industry: "other", industryOther: "  أدوات   زراعية " })).toEqual({
      ok: true,
      category: { storeCategory: null, storeCategoryAr: "أدوات زراعية" },
      industryId: null,
      industryPick: null,
    });
    expect(signupIndustry({ industry: "other", industryOther: "Garden tools" })).toEqual({
      ok: true,
      category: { storeCategory: "Garden tools", storeCategoryAr: null },
      industryId: null,
      industryPick: null,
    });
    const long = signupIndustry({ industry: "other", industryOther: "x".repeat(80) });
    expect(long.ok && long.category.storeCategory).toBe("x".repeat(60));
  });

  it("refuses typed words naming an industry Tallaby can't host", () => {
    expect(signupIndustry({ industry: "other", industryOther: "متجر خمور" })).toEqual({ ok: false, error: "industryNotAllowed" });
    expect(signupIndustry({ industry: "other", industryOther: "Vape shop" })).toEqual({ ok: false, error: "industryNotAllowed" });
  });

  it("needs a known id or at least two typed characters", () => {
    expect(signupIndustry({ industry: "" })).toEqual({ ok: false, error: "industryRequired" });
    expect(signupIndustry({ industry: "no-such-industry" })).toEqual({ ok: false, error: "industryRequired" });
    expect(signupIndustry({ industry: "other", industryOther: " a " })).toEqual({ ok: false, error: "industryRequired" });
    expect(signupIndustry({ industry: "other" })).toEqual({ ok: false, error: "industryRequired" });
    // The client is never trusted: a non-string id is just unknown.
    expect(signupIndustry({ industry: 42 as unknown as string })).toEqual({ ok: false, error: "industryRequired" });
  });
});
