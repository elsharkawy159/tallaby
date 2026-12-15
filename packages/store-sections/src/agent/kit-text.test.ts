import { describe, expect, it } from "vitest";
import { normalizeKitText, stripArabicPrefix, wordStartPattern } from "./kit-text";

describe("kit-text", () => {
  it("folds Arabic letter forms", () => {
    expect(normalizeKitText("أسئلة  شائعة")).toBe(normalizeKitText("اسيله شايعه"));
    expect(normalizeKitText("إِزّاي")).toBe("ازاي");
  });

  it("matches a word at the start of a word, with Arabic prefixes", () => {
    expect(wordStartPattern("question").test("faq questions")).toBe(true);
    expect(wordStartPattern("uestion").test("faq questions")).toBe(false);
    expect(wordStartPattern("أسئلة").test(normalizeKitText("عن الأسئلة"))).toBe(true);
    expect(wordStartPattern("أسئلة").test(normalizeKitText("وللأسئلة"))).toBe(false);
    expect(wordStartPattern("أسئلة").test(normalizeKitText("للأسئلة"))).toBe(true);
  });

  it("strips one attached prefix when two letters or more remain", () => {
    expect(stripArabicPrefix("الأسئلة")).toBe("اسيله");
    expect(stripArabicPrefix("بالصور")).toBe("صور");
    expect(stripArabicPrefix("للبيع")).toBe("بيع");
    expect(stripArabicPrefix("الا")).toBe("الا");
    expect(stripArabicPrefix("banner")).toBe("banner");
  });
});
