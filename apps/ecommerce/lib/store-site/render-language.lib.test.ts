import { describe, expect, it } from "vitest";
import { renderUiText, storeRenderLanguage } from "./render-language.lib";

/** A storefront page's render language (F-144a). */
describe("storeRenderLanguage", () => {
  it("Arabic and English contexts are exactly today's", () => {
    expect(storeRenderLanguage("ar", "ar", { "section.navCart": "x" })).toEqual({ locale: "ar", dir: "rtl" });
    expect(storeRenderLanguage("ar", "en")).toEqual({ locale: "ar", dir: "rtl" });
    expect(storeRenderLanguage("en", "ar", { "section.navCart": "x" })).toEqual({ locale: "en", dir: "ltr" });
    // Anything else, as before: Arabic.
    expect(storeRenderLanguage("xx", "ar")).toEqual({ locale: "ar", dir: "rtl" });
  });

  it("French: English app locale, ltr, the store default and its words", () => {
    expect(storeRenderLanguage("fr", "ar", { "section.navCart": "Panier", "liquid.add_to_cart": "Ajouter", "msg.cart.title": "Panier" })).toEqual({
      locale: "en",
      language: "fr",
      dir: "ltr",
      defaultLocale: "ar",
      uiText: { "section.navCart": "Panier", "liquid.add_to_cart": "Ajouter" },
    });
  });

  it("Persian and Urdu draw right to left; no words, no uiText", () => {
    expect(storeRenderLanguage("fa", "en", {})).toEqual({ locale: "en", language: "fa", dir: "rtl", defaultLocale: "en" });
    expect(storeRenderLanguage("ur", "ar", null)).toMatchObject({ language: "ur", dir: "rtl" });
    expect(storeRenderLanguage("he", "ar")).toMatchObject({ language: "he", dir: "rtl" });
  });

  it("renderUiText keeps only the section and Liquid words", () => {
    expect(renderUiText({ "msg.a": "a", "section.b": "b", "liquid.c": "c", "section.d": "" })).toEqual({ "section.b": "b", "liquid.c": "c" });
    expect(renderUiText({ "msg.a": "a" })).toBeUndefined();
    expect(renderUiText(null)).toBeUndefined();
  });
});
