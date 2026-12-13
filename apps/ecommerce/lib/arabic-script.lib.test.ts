import { describe, expect, it } from "vitest";
import { usesArabicScript } from "./arabic-script.lib";

describe("usesArabicScript (F-144a)", () => {
  it("Arabic, Persian, Urdu, Pashto, Sindhi, Uyghur and Kashmiri", () => {
    for (const code of ["ar", "fa", "ur", "ps", "sd", "ug", "ks", "fa-IR"]) expect(usesArabicScript(code)).toBe(true);
  });
  it("not English, French, or right-to-left languages in other scripts", () => {
    for (const code of ["en", "fr", "he", "yi", "dv", "ku", "xx", ""]) expect(usesArabicScript(code)).toBe(false);
  });
});
