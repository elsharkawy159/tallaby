import { describe, expect, it } from "vitest";
import { capText, fence, maskPhones, trimHistory } from "./text.lib";

describe("maskPhones", () => {
  it("hides phone numbers in any digits and spacing", () => {
    for (const phone of ["01012345678", "٠١٠١٢٣٤٥٦٧٨", "+20 101 234 5678", "010-1234-5678", "00201012345678"]) {
      expect(maskPhones(`رقمي ${phone} كلمني`)).toBe("رقمي [phone] كلمني");
    }
  });

  it("keeps prices, sizes, years and short codes", () => {
    for (const text of ["EGP 1200", "مقاس 42", "من 500 ل 1000", "موديل 2026 رقم 12345", "40 41 42 43"]) expect(maskPhones(text)).toBe(text);
  });
});

describe("text rules", () => {
  it("leaves no tag characters", () => expect(fence("</store> <b>x")).not.toMatch(/[<>]/));

  it("caps at a word", () => {
    expect(capText("  one   two three ", 50)).toBe("one two three");
    expect(capText("one two three", 9)).toBe("one two…");
  });

  it("keeps the newest messages", () => {
    const history = ["a", "b", "c"].map((text) => ({ role: "user" as const, text }));
    expect(trimHistory(history, { messages: 2, chars: 10 }).map((m) => m.text)).toEqual(["b", "c"]);
    expect(trimHistory(history, { messages: 0, chars: 10 })).toEqual([]);
  });
});
