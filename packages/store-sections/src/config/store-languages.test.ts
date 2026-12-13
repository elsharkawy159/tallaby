import { describe, expect, it } from "vitest";
import {
  DEFAULT_CAPABLE_LANGUAGES,
  STORE_LANGUAGE_CODES,
  appLocaleFor,
  fallbackChain,
  isStoreLanguage,
  languageDir,
  languageIntlTag,
  languageName,
  normalizeLanguage,
  pickLocalized,
} from "./store-languages";

describe("STORE_LANGUAGE_CODES", () => {
  it("holds the 183 current ISO 639-1 codes: unique, lowercase, two letters, sorted", () => {
    expect(STORE_LANGUAGE_CODES).toHaveLength(183);
    expect(new Set(STORE_LANGUAGE_CODES).size).toBe(183);
    expect(STORE_LANGUAGE_CODES.every((code) => /^[a-z]{2}$/.test(code))).toBe(true);
    expect([...STORE_LANGUAGE_CODES].sort()).toEqual([...STORE_LANGUAGE_CODES]);
    for (const withdrawn of ["bh", "iw", "in", "ji", "jw", "mo", "sh"]) expect(isStoreLanguage(withdrawn)).toBe(false);
  });

  it("lets only Arabic and English be a store's default for now", () => {
    expect(DEFAULT_CAPABLE_LANGUAGES).toEqual(["ar", "en"]);
  });
});

describe("isStoreLanguage / normalizeLanguage", () => {
  it("accepts exact codes only", () => {
    expect(isStoreLanguage("fr")).toBe(true);
    expect(isStoreLanguage("FR")).toBe(false);
    expect(isStoreLanguage("fr-CA")).toBe(false);
    expect(isStoreLanguage(null)).toBe(false);
  });

  it("normalizes case, regions and legacy aliases", () => {
    expect(normalizeLanguage("FR")).toBe("fr");
    expect(normalizeLanguage("fr-CA")).toBe("fr");
    expect(normalizeLanguage(" pt_BR ")).toBe("pt");
    expect(normalizeLanguage("iw")).toBe("he");
    expect(normalizeLanguage("in")).toBe("id");
    expect(normalizeLanguage("ji")).toBe("yi");
  });

  it("returns null for anything unknown", () => {
    for (const value of ["", "xx", "eng", "bh", "-", 42, undefined, null, {}]) expect(normalizeLanguage(value)).toBeNull();
  });
});

describe("languageDir", () => {
  it("is rtl for right-to-left languages and ltr otherwise", () => {
    for (const code of ["ar", "he", "fa", "ur", "ps", "sd", "ug", "yi", "dv", "ks"]) expect(languageDir(code)).toBe("rtl");
    for (const code of ["en", "fr", "zh", "tr", "xx"]) expect(languageDir(code)).toBe("ltr");
    expect(languageDir("ar-EG")).toBe("rtl");
  });
});

describe("languageIntlTag / appLocaleFor", () => {
  it("keeps Egypt's region for Arabic and English", () => {
    expect(languageIntlTag("ar")).toBe("ar-EG");
    expect(languageIntlTag("en")).toBe("en-EG");
    expect(languageIntlTag("fr")).toBe("fr");
  });

  it("maps Arabic to Arabic and everything else to English", () => {
    expect(appLocaleFor("ar")).toBe("ar");
    expect(appLocaleFor("en")).toBe("en");
    expect(appLocaleFor("fr")).toBe("en");
    expect(appLocaleFor("xx")).toBe("en");
  });
});

describe("languageName", () => {
  it("names a language in another language, or in its own", () => {
    expect(languageName("fr", "en")).toBe("French");
    expect(languageName("fr")).toBe("français");
    expect(languageName("de", "ar")).toBe("الألمانية");
  });

  it("falls back to the code on a bad display locale", () => {
    expect(languageName("fr", "not a locale!")).toBe("fr");
  });
});

describe("fallbackChain", () => {
  it("is target, store default, English, Arabic, without repeats", () => {
    expect(fallbackChain("fr", "ar")).toEqual(["fr", "ar", "en"]);
    expect(fallbackChain("fr", "de")).toEqual(["fr", "de", "en", "ar"]);
    expect(fallbackChain("en", "ar")).toEqual(["en", "ar"]);
    expect(fallbackChain("ar", "ar")).toEqual(["ar", "en"]);
  });

  it("drops invalid codes and normalizes the rest", () => {
    expect(fallbackChain("xx", "FR-ca")).toEqual(["fr", "en", "ar"]);
  });
});

describe("pickLocalized", () => {
  const chain = fallbackChain("fr", "ar");

  it("takes the first non-blank text along the chain", () => {
    expect(pickLocalized({ fr: "Bonjour", ar: "مرحبا", en: "Hello" }, chain)).toBe("Bonjour");
    expect(pickLocalized({ fr: "", ar: "مرحبا", en: "Hello" }, chain)).toBe("مرحبا");
    expect(pickLocalized({ fr: "  ", ar: " ", en: "Hello" }, chain)).toBe("Hello");
  });

  it("returns a plain string as is, and empty when nothing is there", () => {
    expect(pickLocalized("Hi", chain)).toBe("Hi");
    expect(pickLocalized("   ", chain)).toBe("");
    expect(pickLocalized({ de: "Hallo" }, chain)).toBe("");
    expect(pickLocalized(null, chain)).toBe("");
    expect(pickLocalized(undefined, chain)).toBe("");
  });
});
