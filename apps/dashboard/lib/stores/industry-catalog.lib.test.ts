import { describe, expect, it } from "vitest";
import { STORE_INDUSTRIES } from "./industries.lib";
import { INDUSTRY_CATALOG, findCatalogIndustry } from "./industry-catalog.lib";
import { INDUSTRY_ICON_NAMES } from "./industry-popular.lib";
import { isForbiddenIndustry } from "./industry-search.lib";

const storeIds = new Set(STORE_INDUSTRIES.map((industry) => industry.id));

describe("INDUSTRY_CATALOG", () => {
  it("is a big pack with unique kebab ids", () => {
    expect(INDUSTRY_CATALOG.length).toBeGreaterThanOrEqual(250);
    const ids = INDUSTRY_CATALOG.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("names each entry in both languages, within the store category's 60 characters", () => {
    for (const entry of INDUSTRY_CATALOG) {
      expect(entry.ar, entry.id).toMatch(/[؀-ۿ]/);
      expect(entry.en, entry.id).toMatch(/^[A-Z0-9]/);
      expect(entry.ar.length, entry.id).toBeLessThanOrEqual(60);
      expect(entry.en.length, entry.id).toBeLessThanOrEqual(60);
      expect(entry.keywords.length, entry.id).toBeGreaterThan(0);
      expect(INDUSTRY_ICON_NAMES, entry.id).toContain(entry.icon);
    }
  });

  it("has unique names, so a saved category points to one entry", () => {
    for (const lang of ["ar", "en"] as const) {
      const names = INDUSTRY_CATALOG.map((entry) => entry[lang].toLowerCase());
      expect(new Set(names).size, lang).toBe(names.length);
    }
  });

  it("links every entry to a real STORE_INDUSTRIES industry, and keeps every STORE_INDUSTRIES id and name", () => {
    for (const entry of INDUSTRY_CATALOG) if (entry.industry) expect(storeIds, entry.id).toContain(entry.industry);
    for (const industry of STORE_INDUSTRIES) {
      expect(findCatalogIndustry(industry.id)).toMatchObject({ id: industry.id, ar: industry.ar, en: industry.en, industry: industry.id });
    }
  });

  it("names nothing Tallaby can't host", () => {
    for (const entry of INDUSTRY_CATALOG) {
      for (const text of [entry.ar, entry.en, ...entry.keywords]) expect(isForbiddenIndustry(text), `${entry.id}: ${text}`).toBe(false);
    }
  });

  it("finds an entry by id only", () => {
    expect(findCatalogIndustry("abayas")?.en).toBe("Abayas");
    expect(findCatalogIndustry("nope")).toBeNull();
    expect(findCatalogIndustry(undefined)).toBeNull();
  });
});
