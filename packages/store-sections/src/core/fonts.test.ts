import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ARABIC_STORE_FONTS,
  EN_FONT_PAIRINGS,
  FONT_PAIRINGS,
  SAME_AS_ARABIC_PAIRING,
  STORE_FONTS,
  findEnglishFontPairing,
  findFontPairing,
  isLatinOnlyFont,
  storeFontFamily,
} from "./fonts";
import { designSystemToCss, designSystemToTokens } from "./theme";

const ROOT = join(__dirname, "../../../..");

/** The next/font loaders that must define every STORE_FONTS variable. */
const LOADERS = [
  "apps/ecommerce/app/[locale]/(shop)/storefront/[subdomain]/_components/storefront-font.ts",
  "apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/_components/store-fonts.ts",
  "apps/admin/app/(builder)/stores/[storeId]/editor/store-fonts.ts",
];

describe("store fonts", () => {
  it.each(LOADERS)("%s loads exactly STORE_FONTS", (file) => {
    const code = readFileSync(join(ROOT, file), "utf8");
    // `const x = Family_Name({ … variable: "--font-…" … })`
    const loaded = [...code.matchAll(/const (\w+) = (\w+)\(\{[\s\S]*?variable: "(--[\w-]+)"/g)].map(([, local, family, cssVar]) => ({
      local: local!,
      name: family!.replace(/_/g, " "),
      cssVar: cssVar!,
    }));
    expect(loaded.map(({ name, cssVar }) => ({ name, cssVar })).sort((a, b) => a.cssVar.localeCompare(b.cssVar))).toEqual(
      STORE_FONTS.map(({ name, cssVar }) => ({ name, cssVar })).sort((a, b) => a.cssVar.localeCompare(b.cssVar)),
    );
    // Every font is in the exported class list (the ecommerce default font is put on the root on its own).
    const list = /storeFontVariables = \[([^\]]+)\]/.exec(code)?.[1]?.split(",").map((s) => s.trim()) ?? [];
    for (const { local } of loaded) if (local !== "storefrontFont") expect(list, local).toContain(local);
    // A Latin-only font never asks for the Arabic subset, and the others always do.
    for (const font of STORE_FONTS) {
      const call = new RegExp(`${font.name.replace(/ /g, "_")}\\(\\{[^)]*subsets: \\[([^\\]]+)\\]`).exec(code)?.[1] ?? "";
      expect(call.includes('"arabic"'), font.name).toBe(!("latinOnly" in font));
    }
  });

  it("keeps Latin-only fonts out of the Arabic pairings", () => {
    expect(FONT_PAIRINGS.every((p) => !isLatinOnlyFont(p.heading) && !isLatinOnlyFont(p.body))).toBe(true);
    expect(ARABIC_STORE_FONTS.some((f) => isLatinOnlyFont(f.name))).toBe(false);
    expect(new Set(FONT_PAIRINGS.map((p) => p.id)).size).toBe(FONT_PAIRINGS.length);
    expect(new Set(EN_FONT_PAIRINGS.map((p) => p.id)).size).toBe(EN_FONT_PAIRINGS.length);
    expect(EN_FONT_PAIRINGS[0]).toEqual({ id: SAME_AS_ARABIC_PAIRING, heading: null, body: null });
    expect(EN_FONT_PAIRINGS.slice(1).every((p) => storeFontFamily(p.heading) && storeFontFamily(p.body))).toBe(true);
  });

  it("finds the English pairing", () => {
    expect(findEnglishFontPairing({})?.id).toBe(SAME_AS_ARABIC_PAIRING);
    expect(findEnglishFontPairing({ headingFont: "Cairo", bodyFont: "Cairo" })?.id).toBe(SAME_AS_ARABIC_PAIRING);
    expect(findEnglishFontPairing({ headingFontEn: "Playfair Display", bodyFontEn: "DM Sans" })?.id).toBe("playfair");
    expect(findEnglishFontPairing({ headingFontEn: "Inter", bodyFontEn: "Lora" })).toBeNull();
    // English fonts never change the Arabic pairing.
    expect(findFontPairing({ headingFont: "Cairo", bodyFont: "Cairo", headingFontEn: "Inter", bodyFontEn: "Inter" }).id).toBe("cairo");
  });
});

describe("store fonts per storefront language", () => {
  const ds = { colors: {}, spacing: {}, typography: { headingFont: "El Messiri", bodyFont: "Cairo" } };

  it("renders a store with no English fonts the same in both languages", () => {
    expect(designSystemToTokens(ds, { locale: "en" })).toEqual(designSystemToTokens(ds));
    expect(designSystemToTokens(ds, { locale: "ar" })).toEqual(designSystemToTokens(ds));
    expect(designSystemToCss(ds, ".x", { locale: "en" })).toBe(designSystemToCss(ds, ".x"));
  });

  it("uses the English fonts on English pages only", () => {
    const withEn = { ...ds, typography: { ...ds.typography, headingFontEn: "Playfair Display", bodyFontEn: "Cairo" } };
    expect(designSystemToTokens(withEn, { locale: "ar" })).toEqual(designSystemToTokens(ds));
    expect(designSystemToTokens(withEn)).toEqual(designSystemToTokens(ds));
    const en = designSystemToTokens(withEn, { locale: "en" });
    // A Latin-only font falls back to the Arabic font for Arabic letters.
    expect(en["--sf-font-heading"]).toBe("var(--font-sf-playfair), var(--font-sf-el-messiri), system-ui, sans-serif");
    expect(en["--sf-font-body"]).toBe("var(--font-sf-cairo), system-ui, sans-serif");
    // Only one English font set: the other stays the shared one.
    const half = designSystemToTokens({ ...ds, typography: { ...ds.typography, bodyFontEn: "Inter" } }, { locale: "en" });
    expect(half["--sf-font-heading"]).toBe("var(--font-sf-el-messiri), system-ui, sans-serif");
    expect(half["--sf-font-body"]).toBe("var(--font-sf-inter), var(--font-sf-cairo), system-ui, sans-serif");
  });

  it("ignores a Latin-only font as the Arabic font", () => {
    const bad = { colors: {}, spacing: {}, typography: { headingFont: "Inter", bodyFont: "Poppins" } };
    expect(designSystemToTokens(bad)).toEqual({});
    expect(designSystemToTokens(bad, { locale: "ar" })).toEqual({});
    expect(designSystemToTokens(bad, { locale: "en" })).toEqual({});
  });
});
