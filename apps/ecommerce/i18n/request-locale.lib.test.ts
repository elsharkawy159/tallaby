import { describe, expect, it } from "vitest";
import { languageDir } from "@workspace/lib/i18n/store-languages";
import { isRenderableLocale, resolveRequestLocale } from "./request-locale.lib";

describe("request locale (F-144a)", () => {
  it("keeps Arabic and English as before", () => {
    expect(resolveRequestLocale("ar")).toBe("ar");
    expect(resolveRequestLocale("en")).toBe("en");
    expect(resolveRequestLocale(undefined)).toBe("ar");
    expect(resolveRequestLocale("xx")).toBe("ar");
  });

  it("keeps another store language as the request locale", () => {
    expect(resolveRequestLocale("fr")).toBe("fr");
    expect(resolveRequestLocale("ku")).toBe("ku");
    expect(resolveRequestLocale("FR")).toBe("ar");
  });

  it("formats dates and numbers in every registry language without throwing", () => {
    for (const code of ["fr", "ku", "fa", "tr", "zu"]) {
      const locale = resolveRequestLocale(code);
      expect(() => new Intl.NumberFormat(locale).format(1234.5)).not.toThrow();
      expect(() => new Intl.DateTimeFormat(locale).format(new Date(0))).not.toThrow();
    }
  });

  it("renders the root layout for ar, en and store languages only, with their direction", () => {
    expect(isRenderableLocale("ar")).toBe(true);
    expect(isRenderableLocale("en")).toBe(true);
    expect(isRenderableLocale("fr")).toBe(true);
    expect(isRenderableLocale("fa")).toBe(true);
    expect(isRenderableLocale("xx")).toBe(false);
    expect(isRenderableLocale("storefront")).toBe(false);
    expect(languageDir("fr")).toBe("ltr");
    expect(languageDir("fa")).toBe("rtl");
    expect(languageDir("ar")).toBe("rtl");
  });
});
