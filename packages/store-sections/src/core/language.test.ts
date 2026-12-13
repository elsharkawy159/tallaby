/**
 * Store languages beyond Arabic and English on the content readers (ROADMAP.md
 * F-144a, plan T4): a third language key is accepted, kept and read with the
 * fallback chain. Arabic and English are frozen in `render/locale.regression.test.tsx`.
 */
import { describe, expect, it } from "vitest";
import { normalizeCodeNodeProps } from "../code/code-node";
import { translate } from "../code/liquid-filters";
import { codeLocalePrefix, localizeCodePath, localText } from "../code/render-code.server";
import { normalizeSettingValue, type SettingDef } from "../code/section-schema";
import { chromeText, readFooterDesign } from "../config/chrome-design";
import { siteNavPages } from "../config/site-nav.lib";
import { sectionInstanceSchema, sitePageSchema } from "../config/schema";
import { ctxText, SECTION_COPY, sectionText } from "./copy";
import { chainOf, cleanLanguageTexts, firstText, languageContext } from "./language";
import { resolveSectionForLocale } from "./locale";
import { STOREFRONT_UI_SOURCE } from "./storefront-ui-source";

const textDef: SettingDef = { type: "text", id: "title", label: "Title" } as SettingDef;

describe("code section values in any store language", () => {
  it("normalizeSettingValue keeps fr and always gives ar and en", () => {
    expect(normalizeSettingValue(textDef, { ar: "مرحبا", en: "Hello", fr: "Bonjour" })).toEqual({ ar: "مرحبا", en: "Hello", fr: "Bonjour" });
    expect(normalizeSettingValue(textDef, { fr: "Bonjour" })).toEqual({ ar: "", en: "", fr: "Bonjour" });
    // Unknown keys and non-strings are dropped, as before.
    expect(normalizeSettingValue(textDef, { ar: "a", en: "b", xx: "c", de: 3 })).toEqual({ ar: "a", en: "b" });
    // Same cap per value.
    expect((normalizeSettingValue(textDef, { ar: "", en: "", fr: "x".repeat(5000) }) as { fr: string }).fr.length).toBeLessThan(5000);
  });

  it("a code node with { ar, en, fr } settings parses and keeps fr, rich text cleaned in every language", () => {
    const { props } = normalizeCodeNodeProps(
      {
        source: "<p>{{ section.settings.title }}</p>",
        schema: { name: "x", settings: [{ type: "text", id: "title", label: "Title" }, { type: "richtext", id: "body", label: "Body" }] },
        settings: { title: { ar: "مرحبا", en: "Hello", fr: "Bonjour" }, body: { ar: "<b>أ</b>", en: "<b>b</b>", fr: "<i>c</i>" } },
      },
      { cleanRichText: (html) => html.replace(/<[^>]+>/g, "") },
    );
    expect(props.settings.title).toEqual({ ar: "مرحبا", en: "Hello", fr: "Bonjour" });
    expect(props.settings.body).toEqual({ ar: "أ", en: "b", fr: "c" });
  });

  it("localText walks the chain; a language code alone keeps today's ar/en reading", () => {
    const value = { ar: "مرحبا", en: "Hello", fr: "Bonjour" };
    expect(localText(value, ["fr", "ar", "en"])).toBe("Bonjour");
    expect(localText({ ar: "مرحبا", en: "Hello" }, ["fr", "ar", "en"])).toBe("مرحبا");
    expect(localText({ ar: "مرحبا", en: "Hello" }, ["fr", "en", "ar"])).toBe("Hello");
    expect(localText(value, "ar")).toBe("مرحبا");
    expect(localText({ ar: "", en: "Hello" }, "ar")).toBe("Hello");
  });

  it("codeLocalePrefix prefixes any language other than the store's default", () => {
    expect(codeLocalePrefix("fr", "ar")).toBe("/fr");
    expect(codeLocalePrefix("fr", "en")).toBe("/fr");
    expect(codeLocalePrefix("ar", "ar")).toBe("");
    expect(localizeCodePath("/products", "/fr")).toBe("/fr/products");
    expect(localizeCodePath("/fr/products", "/fr")).toBe("/fr/products");
    expect(localizeCodePath("/fresh", "/fr")).toBe("/fr/fresh");
  });
});

describe("builder overlays and page names", () => {
  it("a section instance with a fr overlay parses and keeps it", () => {
    const parsed = sectionInstanceSchema.parse({ id: "s1", sectionId: "hero", version: 1, props: { title: "مرحبا" }, translations: { en: { title: "Hello" }, fr: { title: "Bonjour" } } });
    expect(parsed.translations?.fr).toEqual({ title: "Bonjour" });
    expect(sectionInstanceSchema.safeParse({ id: "s1", sectionId: "hero", version: 1, translations: { xx: {} } }).success).toBe(false);
  });

  it("resolveSectionForLocale merges a fr overlay", () => {
    const instance = sectionInstanceSchema.parse({ id: "s1", sectionId: "hero", version: 1, props: { title: "مرحبا", image: "a.jpg" }, translations: { en: { title: "Hello" }, fr: { title: "Bonjour" } } });
    expect(resolveSectionForLocale(instance, "fr", "ar").props).toEqual({ title: "Bonjour", image: "a.jpg" });
    expect(resolveSectionForLocale(instance, "en", "ar").props).toEqual({ title: "Hello", image: "a.jpg" });
  });

  it("page names accept any store language and drop other keys", () => {
    const page = sitePageSchema.parse({ slug: "about", name: "من نحن", names: { fr: "À propos", ar: "من نحن", xx: "?" }, content: { sections: [] } });
    expect(page.names).toEqual({ ar: "من نحن", fr: "À propos" });
    expect(Object.keys(page.names!)).toEqual(["ar", "fr"]);
    expect(sitePageSchema.safeParse({ slug: "about", name: "x", names: { fr: "y".repeat(81) }, content: { sections: [] } }).success).toBe(false);
    expect(siteNavPages({ pages: [{ ...page, isHome: false, showInNav: true }] }, "fr")[0]!.name).toBe("À propos");
    expect(siteNavPages({ pages: [{ ...page, isHome: false, showInNav: true }] }, "de")[0]!.name).toBe("من نحن");
  });
});

describe("ChromeText", () => {
  it("falls back fr → store default → en → ar", () => {
    expect(chromeText({ ar: "أ", en: "E", fr: "F" }, "fr", "ar")).toBe("F");
    expect(chromeText({ ar: "أ", en: "E" }, "fr", "ar")).toBe("أ");
    expect(chromeText({ ar: "أ", en: "E" }, "fr", "en")).toBe("E");
    expect(chromeText({ ar: "أ", en: "E" }, "fr")).toBe("E");
    expect(chromeText({ ar: "أ" }, "fr")).toBe("أ");
    expect(chromeText(undefined, "fr")).toBe("");
  });

  it("stored chrome texts keep a third language", () => {
    const design = readFooterDesign({ props: { chromeDesign: { copyright: { ar: "حقوق", fr: "Droits" } } } });
    expect(design.copyright).toEqual({ ar: "حقوق", fr: "Droits" });
  });
});

describe("built-in words", () => {
  it("sectionText reads uiText first, else today's word", () => {
    expect(sectionText("navCart", "en", undefined, { "section.navCart": "Panier" })).toBe("Panier");
    expect(sectionText("onlyLeft", "en", { n: 3 }, { "section.onlyLeft": "Plus que {n}" })).toBe("Plus que 3");
    expect(sectionText("navCart", "en", undefined, { "section.navCart": "" })).toBe(SECTION_COPY.navCart.en);
    expect(sectionText("navCart", "ar", undefined, {})).toBe(SECTION_COPY.navCart.ar);
    expect(ctxText({ locale: "en", uiText: { "section.navCart": "Panier" } }, "navCart")).toBe("Panier");
  });

  it("Liquid's t reads uiText first, for known words only", () => {
    expect(translate("add_to_cart", "en", { "liquid.add_to_cart": "Ajouter au panier" })).toBe("Ajouter au panier");
    expect(translate("add_to_cart", "en")).toBe("Add to cart");
    expect(translate("my_word", "en", { "liquid.my_word": "x" })).toBe("my_word");
  });

  it("STOREFRONT_UI_SOURCE lists every section word and Liquid word in English", () => {
    expect(STOREFRONT_UI_SOURCE["section.navCart"]).toBe("Cart");
    expect(STOREFRONT_UI_SOURCE["liquid.add_to_cart"]).toBe("Add to cart");
    expect(Object.keys(STOREFRONT_UI_SOURCE).filter((k) => k.startsWith("section.")).length).toBe(Object.keys(SECTION_COPY).length);
    for (const value of Object.values(STOREFRONT_UI_SOURCE)) expect(value.length).toBeGreaterThan(0);
  });
});

describe("language helpers", () => {
  it("chainOf and languageContext", () => {
    expect(chainOf({ locale: "ar" })).toEqual(["ar", "en"]);
    expect(chainOf({ locale: "en", language: "fr", defaultLocale: "ar" })).toEqual(["fr", "ar", "en"]);
    expect(languageContext("fa")).toEqual({ locale: "en", language: "fa", dir: "rtl" });
    expect(languageContext("ar")).toEqual({ locale: "ar", language: "ar", dir: "rtl" });
  });

  it("firstText keeps a blank-but-not-empty text like `||`; cleanLanguageTexts puts ar and en first", () => {
    expect(firstText({ ar: " ", en: "E" }, ["ar", "en"])).toBe(" ");
    expect(firstText({ ar: "", en: "E" }, ["ar", "en"])).toBe("E");
    expect(Object.keys(cleanLanguageTexts({ fr: "F", en: "E", ar: "A", xx: "X" }, (v) => String(v)))).toEqual(["ar", "en", "fr"]);
  });
});

describe("third-language inputs that T0 froze before F-144a T4", () => {
  it("{ fr } and { ar, fr } now keep fr (ar/en-only inputs unchanged: render/locale.regression.test.tsx)", () => {
    expect(normalizeSettingValue(textDef, { fr: "Bonjour" })).toEqual({ ar: "", en: "", fr: "Bonjour" });
    expect(normalizeSettingValue(textDef, { ar: "مرحبا", fr: "Bonjour" })).toEqual({ ar: "مرحبا", en: "", fr: "Bonjour" });
  });
});
