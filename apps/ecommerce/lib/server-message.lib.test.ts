import { describe, expect, it } from "vitest";
import { readableMessage } from "./server-message.lib";

/** Server actions answer in English; most shoppers read Arabic. */
describe("readableMessage", () => {
  it("shows an English answer only on an English page", () => {
    expect(readableMessage("Variant not found", "تعذر التحديث", "ar")).toBe("تعذر التحديث");
    expect(readableMessage("This order isn’t yours…", "تعذر التحديث", "ar")).toBe("تعذر التحديث");
    expect(readableMessage("Variant not found", "Couldn't update", "en")).toBe("Variant not found");
  });

  it("an answer already in the shopper's language is shown as it is", () => {
    expect(readableMessage("الحد الأدنى للطلب 3 قطع", "تعذر التحديث", "ar")).toBe("الحد الأدنى للطلب 3 قطع");
  });

  it("an answer worth explaining has its own words, in both languages", () => {
    const known = { "Invalid login credentials": "البريد أو كلمة المرور غير صحيحة" };
    expect(readableMessage("Invalid login credentials", "فشل الدخول", "ar", known)).toBe("البريد أو كلمة المرور غير صحيحة");
    expect(readableMessage("toString", "فشل الدخول", "ar", known)).toBe("فشل الدخول");
  });

  it("no answer gives the page's own text", () => {
    expect(readableMessage(undefined, "تعذر التحديث", "ar")).toBe("تعذر التحديث");
    expect(readableMessage("", "Couldn't update", "en")).toBe("Couldn't update");
  });
});
